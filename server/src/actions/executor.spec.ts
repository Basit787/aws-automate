import { z } from 'zod';
import type { CliResult, Command } from '../aws/types.js';
import { execute } from './executor.js';
import { formatCommand } from './lib/format.js';
import { getPath } from './lib/path.js';
import type { ActionCtx, Plan, WriteAction } from './types.js';

const ok = (json: unknown = {}, stdout = JSON.stringify(json)): CliResult => ({ exitCode: 0, stdout, stderr: '', json, timedOut: false });
const fail = (stderr: string, timedOut = false): CliResult => ({ exitCode: 1, stdout: '', stderr, timedOut });

function ctxWith(responses: Record<string, CliResult>, calls: Command[] = []): ActionCtx {
  return {
    run: async (cmd) => {
      calls.push(cmd);
      return responses[cmd.args[0] ?? ''] ?? ok();
    },
    region: 'eu-west-1',
    account: '1',
    emulatorRegistry: '127.0.0.1:5100',
    info: { permissionSummary: () => '', whoami: () => ({}) },
  };
}

function plan(steps: Plan['steps'], extra: Partial<Plan> = {}): Plan {
  return { actionId: 't', input: {}, title: 'T', destructive: false, facts: [], steps, ...extra };
}

function actionReturning(p: () => Plan): WriteAction {
  return {
    id: 't',
    service: 's3',
    level: 'create',
    mutating: true,
    description: '',
    inputSchema: z.object({}),
    iamActions: [],
    prepare: async () => p(),
  };
}

const audit = () => {
  const entries: unknown[] = [];
  return { entries, append: async (e: unknown) => void entries.push(e) };
};

describe('getPath', () => {
  it('supports dots, indexes and [?k=v] filters', () => {
    const o = { tasks: [{ attachments: [{ details: [{ name: 'subnetId', value: 's' }, { name: 'networkInterfaceId', value: 'eni-1' }] }] }] };
    expect(getPath(o, 'tasks[0].attachments[0].details[?name=networkInterfaceId].value')).toBe('eni-1');
    expect(getPath(o, 'tasks[3].x')).toBeUndefined();
  });
});

describe('execute', () => {
  const twoSteps = () =>
    plan([
      { id: 'a', kind: 'write', summary: '', cmd: { bin: 'aws', args: ['first'] }, capture: { id: 'Thing.Id' } },
      { id: 'b', kind: 'write', summary: '', cmd: { bin: 'aws', args: ['second', '--x', '{{a.id}}'] } },
    ]);

  it('resolves {{step.name}} refs from captures and audits writes', async () => {
    const calls: Command[] = [];
    const a = audit();
    const res = await execute(twoSteps(), actionReturning(twoSteps), ctxWith({ first: ok({ Thing: { Id: 'xyz' } }) }, calls), a, () => {});
    expect(res.status).toBe('ok');
    expect(calls[1].args).toEqual(['second', '--x', 'xyz']);
    expect(a.entries).toHaveLength(2);
  });

  it('feeds stdinFrom from an earlier $raw capture and does not audit reads', async () => {
    const p = () =>
      plan([
        { id: 'pw', kind: 'read', summary: '', cmd: { bin: 'aws', args: ['pw'], raw: true }, capture: { v: '$raw' }, sensitive: true },
        { id: 'login', kind: 'read', summary: '', cmd: { bin: 'docker', args: ['login'] }, stdinFrom: 'pw.v' },
      ]);
    const calls: Command[] = [];
    const a = audit();
    const events: any[] = [];
    await execute(p(), actionReturning(p), ctxWith({ pw: ok(undefined, 'secret-token\n') }, calls), a, (e) => events.push(e));
    expect(calls[1].stdin).toBe('secret-token');
    expect(a.entries).toHaveLength(0);
    expect(JSON.stringify(events)).not.toContain('secret-token');
  });

  it('stops on the first failed step and reports completed ids', async () => {
    const calls: Command[] = [];
    const res = await execute(twoSteps(), actionReturning(twoSteps), ctxWith({ first: fail('AccessDenied') }, calls), audit(), () => {});
    expect(res).toMatchObject({ status: 'error', failedStep: 'a', completed: [] });
    expect(calls).toHaveLength(1);
  });

  it('reports a timeout as an error', async () => {
    const res = await execute(twoSteps(), actionReturning(twoSteps), ctxWith({ first: fail('Timed out after 5 ms', true) }), audit(), () => {});
    expect(res.status).toBe('error');
  });

  it('returns needs_approval and runs nothing when re-prepare differs', async () => {
    const calls: Command[] = [];
    const changed = () => plan([...twoSteps().steps, { id: 'c', kind: 'write', summary: '', cmd: { bin: 'aws', args: ['extra'] } }]);
    const res = await execute(twoSteps(), actionReturning(changed), ctxWith({}, calls), audit(), () => {});
    expect(res.status).toBe('needs_approval');
    expect(calls).toHaveLength(0);
  });

  it('retries a step with retry until it succeeds', async () => {
    let n = 0;
    const p = () => plan([{ id: 'r', kind: 'write', summary: '', cmd: { bin: 'aws', args: ['r'] }, retry: { times: 3, delayMs: 1 } }]);
    const ctx = ctxWith({});
    ctx.run = async () => (++n < 3 ? fail('not yet') : ok());
    const res = await execute(p(), actionReturning(p), ctx, audit(), () => {});
    expect(res.status).toBe('ok');
    expect(n).toBe(3);
  });

  it('fails a step with failIfEmpty when stdout is empty', async () => {
    const p = () => plan([{ id: 'd', kind: 'read', summary: '', cmd: { bin: 'git', args: ['ls-files'] }, failIfEmpty: 'No Dockerfile' }]);
    const res = await execute(p(), actionReturning(p), ctxWith({ 'ls-files': ok(undefined, '') }), audit(), () => {});
    expect(res).toMatchObject({ status: 'error', error: 'No Dockerfile' });
  });

  it('runs cleanup even when a step fails', async () => {
    let cleaned = false;
    const p = () => plan(twoSteps().steps, { cleanup: async () => void (cleaned = true) });
    await execute(p(), actionReturning(p), ctxWith({ first: fail('x') }), audit(), () => {});
    expect(cleaned).toBe(true);
  });

  it('formatCommand renders refs as placeholders', () => {
    expect(formatCommand({ bin: 'aws', args: ['ec2', 'x', '--group-id', '{{sg-create.groupId}}'] })).toBe(
      'aws ec2 x --group-id <groupId from step sg-create>',
    );
  });
});
