import { homedir } from 'node:os';
import { FileAuditRepository } from '../actions/repositories/file-audit.repository.js';
import { CliRunner, type ExecFileImpl } from './cli-runner.js';
import { scrub } from './lib/scrub.js';

const secrets = { accessKeyId: 'AKIAABCDEFGHIJKLMNOP', secretAccessKey: 'abc/def+ghi1234567890SECRET', region: 'eu-west-1' };

function fake(result: { err?: unknown; stdout?: string; stderr?: string }) {
  const calls: { file: string; args: string[]; options: any; stdin?: string }[] = [];
  const impl: ExecFileImpl = (file, args, options, cb) => {
    const call: (typeof calls)[number] = { file, args, options };
    calls.push(call);
    setImmediate(() => cb((result.err as any) ?? null, result.stdout ?? '', result.stderr ?? ''));
    return { stdin: { end: (d?: string) => void (call.stdin = d) } };
  };
  return { impl, calls };
}

describe('scrub', () => {
  it('leaves short emulator secrets alone so names like test-bucket survive', () => {
    expect(scrub('test-bucket', { secretAccessKey: 'test' })).toBe('test-bucket');
  });

  it('replaces the exact secret and AKIA/ASIA ids', () => {
    const t = `key ${secrets.secretAccessKey} id AKIAABCDEFGHIJKLMNOP tmp ASIAABCDEFGHIJKLMNOP`;
    expect(scrub(t, secrets)).toBe('key [redacted] id [redacted] tmp [redacted]');
  });
});

describe('CliRunner', () => {
  it('passes only the allowed env keys with an isolated HOME', async () => {
    const r = new CliRunner();
    const f = fake({ stdout: '{}' });
    r.execFileImpl = f.impl;
    await r.run({ bin: 'aws', args: ['sts', 'get-caller-identity'] }, secrets);
    const env = f.calls[0].options.env;
    expect(Object.keys(env).sort()).toEqual([
      'AWS_ACCESS_KEY_ID',
      'AWS_DEFAULT_REGION',
      'AWS_PAGER',
      'AWS_SECRET_ACCESS_KEY',
      'HOME',
      'PATH',
    ]);
    expect(env.HOME).not.toBe(homedir());
    expect(f.calls[0].options.shell).toBeFalsy();
  });

  it('points the CLI at a local emulator with AWS_ENDPOINT_URL', async () => {
    const r = new CliRunner();
    const f = fake({ stdout: '{}' });
    r.execFileImpl = f.impl;
    await r.run({ bin: 'aws', args: ['s3api', 'list-buckets'] }, { ...secrets, endpointUrl: 'http://host.docker.internal:4566' });
    expect(f.calls[0].options.env.AWS_ENDPOINT_URL).toBe('http://host.docker.internal:4566');
    expect(f.calls[0].args).not.toContain('--endpoint-url');
  });

  it('appends --output json for aws unless raw, and parses json', async () => {
    const r = new CliRunner();
    const f = fake({ stdout: '{"a":1}' });
    r.execFileImpl = f.impl;
    const res = await r.run({ bin: 'aws', args: ['s3api', 'list-buckets'] }, secrets);
    expect(f.calls[0].args).toEqual(['s3api', 'list-buckets', '--output', 'json']);
    expect(res.json).toEqual({ a: 1 });
    await r.run({ bin: 'aws', args: ['ecr', 'get-login-password'], raw: true }, secrets);
    expect(f.calls[1].args).toEqual(['ecr', 'get-login-password']);
  });

  it('scrubs stderr and reports the exit code', async () => {
    const r = new CliRunner();
    r.execFileImpl = fake({ err: Object.assign(new Error('x'), { code: 255 }), stderr: `bad ${secrets.secretAccessKey}` }).impl;
    const res = await r.run({ bin: 'aws', args: ['s3', 'ls'] }, secrets);
    expect(res.exitCode).toBe(255);
    expect(res.stderr).toBe('bad [redacted]');
  });

  it('reports timeouts', async () => {
    const r = new CliRunner();
    r.execFileImpl = fake({ err: Object.assign(new Error('killed'), { killed: true, signal: 'SIGTERM' }) }).impl;
    const res = await r.run({ bin: 'docker', args: ['build', '.'], timeoutMs: 5 }, secrets);
    expect(res.timedOut).toBe(true);
    expect(res.exitCode).not.toBe(0);
    expect(res.stderr).toContain('Timed out after 5 ms');
  });

  it('writes stdin', async () => {
    const r = new CliRunner();
    const f = fake({});
    r.execFileImpl = f.impl;
    await r.run({ bin: 'docker', args: ['login'], stdin: 'pw' }, secrets);
    expect(f.calls[0].stdin).toBe('pw');
  });
});

describe('FileAuditRepository', () => {
  it('appends one scrubbed JSON line', async () => {
    const { mkdtemp, readFile } = await import('node:fs/promises');
    const { tmpdir } = await import('node:os');
    const dir = await mkdtemp(`${tmpdir()}/aa-audit-`);
    const log = new FileAuditRepository(dir);
    await log.append({ accountId: 'a1', accountName: 'prod', actionId: 'x', planTitle: 'T', stepId: 's', cmd: ['aws', 'iam', 'get-user', 'AKIAABCDEFGHIJKLMNOP'], exitCode: 0 });
    const lines = (await readFile(`${dir}/audit.log`, 'utf8')).trim().split('\n');
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0])).toMatchObject({ actionId: 'x', stepId: 's', cmd: ['aws', 'iam', 'get-user', '[redacted]'], exitCode: 0 });
  });
});
