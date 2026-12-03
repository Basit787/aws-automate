import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { CliRunner } from '../src/aws/cli-runner.js';
import type { Command, Secrets } from '../src/aws/types.js';
import { configureApp } from '../src/main.js';
import { TEMP_KEY_MESSAGE, VaultService } from '../src/vault/vault.service.js';

const ORIGIN = 'http://localhost:3000';
const KEY = 'AKIAABCDEFGHIJKWXYZ0';
const KEY_2 = 'AKIAZZZZZZZZZZZZZZZ2';
const SECRET = 'e2e/secret+value1234567890ABCDEFGHIJ';
const PASSWORD = 'correct horse battery';
const EMAIL = 'me@example.com';

class FakeCli {
  stsOk = true;
  rootKeys = new Set<string>();

  async run(cmd: Command, secrets: Secrets) {
    if (cmd.args[0] === 'sts') {
      if (secrets.endpointUrl === 'http://10.255.255.1:4566') {
        return { exitCode: 255, stdout: '', stderr: 'Timed out after 20000 ms.', timedOut: true };
      }
      if (!this.stsOk) {
        return { exitCode: 255, stdout: '', stderr: 'InvalidClientTokenId: The security token is invalid', timedOut: false };
      }
      const account = secrets.accessKeyId === KEY_2 ? '222222222222' : '111111111111';
      const arn = this.rootKeys.has(secrets.accessKeyId) ? `arn:aws:iam::${account}:root` : `arn:aws:iam::${account}:user/me`;
      return { exitCode: 0, stdout: '', stderr: '', json: { Account: account, Arn: arn }, timedOut: false };
    }
    if (cmd.args[1] === 'simulate-principal-policy') {
      const names = cmd.args.slice(cmd.args.indexOf('--action-names') + 1);
      return {
        exitCode: 0,
        stdout: '',
        stderr: '',
        json: { EvaluationResults: names.map((n) => ({ EvalActionName: n, EvalDecision: 'allowed' })) },
        timedOut: false,
      };
    }
    return { exitCode: 0, stdout: '{}', stderr: '', json: {}, timedOut: false };
  }
}

describe('auth + vault + accounts (e2e)', () => {
  let app: INestApplication;
  let cli: FakeCli;
  const bodies: string[] = [];

  beforeEach(async () => {
    const dataDir = await mkdtemp(path.join(tmpdir(), 'aa-e2e-'));
    cli = new FakeCli();
    const config = new ConfigService({
      DATA_DIR: dataDir,
      ANTHROPIC_API_KEY: '',
      LLM_PROVIDER: 'anthropic',
      DATABASE_URL: '',
      OLLAMA_URL: 'http://127.0.0.1:11434',
      OLLAMA_MODEL: 'x',
      BETTER_AUTH_SECRET: 'test-secret-test-secret-test-secret-1234',
      BETTER_AUTH_URL: ORIGIN,
    });
    const mod = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ConfigService)
      .useValue(config)
      .overrideProvider(CliRunner)
      .useValue(cli)
      .compile();
    app = configureApp(mod.createNestApplication({ bodyParser: false }));
    mod.get(VaultService).kdf = { name: 'scrypt', N: 2 ** 14, r: 8, p: 1 };
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  afterAll(() => {
    for (const b of bodies) {
      expect(b).not.toContain(SECRET);
    }
  });

  const http = () => request(app.getHttpServer());
  const record = (r: request.Response) => {
    bodies.push(JSON.stringify(r.body) + JSON.stringify(r.headers));
    return r;
  };
  const cookieOf = (r: request.Response) =>
    ((r.headers['set-cookie'] ?? []) as unknown as string[]).map((c) => c.split(';')[0]).join('; ');
  const signUp = (over: Record<string, unknown> = {}) =>
    http().post('/api/setup').set('Origin', ORIGIN).send({ name: 'Me', email: EMAIL, password: PASSWORD, ...over }).then(record);
  const addFirstAccount = (cookie: string, over: Record<string, unknown> = {}) =>
    http()
      .post('/api/accounts')
      .set('Cookie', cookie)
      .send({ name: 'prod', accessKeyId: KEY, secretAccessKey: SECRET, region: 'ap-south-1', ...over })
      .then(record);
  // sign up + first account; returns the add-account response with the session cookie attached
  const doSetup = async () => {
    const r = await signUp();
    const cookie = cookieOf(r);
    const added = await addFirstAccount(cookie);
    return Object.assign(added, { cookie });
  };

  it('starts in setup', async () => {
    await http().get('/api/does-not-exist').expect(404);
    expect((await http().get('/api/status').expect(200)).body).toEqual({ state: 'setup' });
  });

  it('sign-up takes only the login; the first AWS account comes after', async () => {
    expect((await signUp({ password: 'short' })).body.error).toMatch(/at least 8/);
    expect((await signUp({ email: 'nope' })).body.error).toMatch(/email/);
    const r = await signUp();
    expect(r.body).toEqual({ state: 'needs_account', user: expect.objectContaining({ email: EMAIL }) });
    const cookie = cookieOf(r);
    expect((await http().get('/api/permissions').set('Cookie', cookie).expect(401)).body.state).toBe('needs_account');
    expect((await addFirstAccount(cookie, { accessKeyId: 'ASIAABCDEFGHIJKLMNOP' })).body.error).toBe(TEMP_KEY_MESSAGE);
    cli.stsOk = false;
    expect((await addFirstAccount(cookie)).body.error).toMatch(/AWS rejected these keys/);
    cli.stsOk = true;
    const added = await addFirstAccount(cookie);
    expect(added.body).toMatchObject({ accountName: 'prod', accounts: [expect.objectContaining({ active: true })] });
    expect((await http().get('/api/status').set('Cookie', cookie)).body.state).toBe('unlocked');
  });

  it('setup signs in; sign-out locks; sign-in with the same password unlocks', async () => {
    const first = await signUp();
    expect(first.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
    const cookie = cookieOf(first);
    await addFirstAccount(cookie).then((r) => expect(r.status).toBe(200));
    const status = await http().get('/api/status').set('Cookie', cookie);
    expect(status.body).toMatchObject({ state: 'unlocked', accountName: 'prod', maskedKeyId: 'AKIA••••XYZ0', user: { email: EMAIL } });

    record(await http().get('/api/permissions').set('Cookie', cookie).expect(200));
    expect((await http().get('/api/permissions').expect(401)).body.state).toBe('signed_out');
    expect((await signUp()).body.error).toBe('Already set up');

    await http().post('/api/auth/sign-out').set('Origin', ORIGIN).set('Cookie', cookie).send({}).expect(200);
    expect((await http().get('/api/status')).body.state).toBe('signed_out');

    const bad = await http().post('/api/auth/sign-in/email').set('Origin', ORIGIN).send({ email: EMAIL, password: 'wrong password!!' });
    expect(bad.status).toBe(401);
    const signIn = await http().post('/api/auth/sign-in/email').set('Origin', ORIGIN).send({ email: EMAIL, password: PASSWORD }).expect(200);
    expect((await http().get('/api/status').set('Cookie', cookieOf(signIn))).body.state).toBe('unlocked');
  });

  it('browser sign-up is blocked after setup', async () => {
    await doSetup();
    const r = await http().post('/api/auth/sign-up/email').set('Origin', ORIGIN).send({ name: 'x', email: 'x@y.z', password: PASSWORD });
    expect(r.status).toBe(403);
  });

  it('lock keeps the session; unlock needs the password', async () => {
    const { cookie } = await doSetup();
    await http().post('/api/lock').set('Cookie', cookie).expect(200);
    expect((await http().get('/api/status').set('Cookie', cookie)).body.state).toBe('locked');
    expect((await http().get('/api/permissions').set('Cookie', cookie).expect(401)).body.state).toBe('locked');
    await http().post('/api/unlock').set('Cookie', cookie).send({ password: 'wrong password!!' }).expect(401);
    const ok = record(await http().post('/api/unlock').set('Cookie', cookie).send({ password: PASSWORD }).expect(200));
    expect(ok.body.state).toBe('unlocked');
  });

  it('manages several AWS accounts', async () => {
    const { cookie } = await doSetup();
    const dup = await http().post('/api/accounts').set('Cookie', cookie).send({ name: 'copy', accessKeyId: KEY, secretAccessKey: SECRET, region: 'us-east-1' });
    expect(dup.body.error).toMatch(/already saved/);

    const added = record(
      await http()
        .post('/api/accounts')
        .set('Cookie', cookie)
        .send({ name: 'staging', accessKeyId: KEY_2, secretAccessKey: SECRET, region: 'eu-west-1' })
        .expect(200),
    );
    expect(added.body.accounts).toHaveLength(2);
    expect(added.body.accountName).toBe('prod');
    const staging = added.body.accounts.find((a: { name: string }) => a.name === 'staging');
    expect(staging.identity.account).toBe('222222222222');

    const switched = await http().post(`/api/accounts/${staging.id}/activate`).set('Cookie', cookie).expect(200);
    expect(switched.body).toMatchObject({ accountName: 'staging', region: 'eu-west-1', activeAccountId: staging.id });
    const perms = await http().get('/api/permissions').set('Cookie', cookie).expect(200);
    expect(perms.body.map.identity.account).toBe('222222222222');

    const renamed = await http().patch(`/api/accounts/${staging.id}`).set('Cookie', cookie).send({ name: 'stage', region: 'us-west-2' }).expect(200);
    expect(renamed.body).toMatchObject({ accountName: 'stage', region: 'us-west-2' });

    const removed = await http().delete(`/api/accounts/${staging.id}`).set('Cookie', cookie).expect(200);
    expect(removed.body.accounts).toHaveLength(1);
    expect(removed.body.accountName).toBe('prod');
    const last = await http().delete(`/api/accounts/${removed.body.activeAccountId}`).set('Cookie', cookie);
    expect(last.body.error).toMatch(/at least one account/);
  });

  it('accepts a local emulator account with dummy keys', async () => {
    const { cookie } = await doSetup();
    const bad = await http()
      .post('/api/accounts')
      .set('Cookie', cookie)
      .send({ name: 'floci', accessKeyId: 'test', secretAccessKey: 'test', region: 'us-east-1' });
    expect(bad.body.error).toMatch(/accessKeyId/);
    const r = await http()
      .post('/api/accounts')
      .set('Cookie', cookie)
      .send({ name: 'floci', accessKeyId: 'test', secretAccessKey: 'test', region: 'us-east-1', endpointUrl: 'http://host.docker.internal:4566' })
      .expect(200);
    const unreachable = await http()
      .post('/api/accounts')
      .set('Cookie', cookie)
      .send({ name: 'far', accessKeyId: 'test2', secretAccessKey: 'test', region: 'us-east-1', endpointUrl: 'http://10.255.255.1:4566' });
    expect(unreachable.body.error).toMatch(/Could not reach http:\/\/10\.255\.255\.1:4566.*host\.docker\.internal/);
    const floci = r.body.accounts.find((a: { name: string }) => a.name === 'floci');
    expect(floci.endpointUrl).toBe('http://host.docker.internal:4566');
    expect(r.body.rootWarning).toBeFalsy();
  });

  it('flags a root identity when adding an account', async () => {
    const { cookie } = await doSetup();
    cli.rootKeys.add(KEY_2);
    const r = await http().post('/api/accounts').set('Cookie', cookie).send({ name: 'root', accessKeyId: KEY_2, secretAccessKey: SECRET, region: 'us-east-1' });
    expect(r.body.rootWarning).toBe(true);
  });

  it('changing the password re-encrypts the vault; deleting resets to setup', async () => {
    const { cookie: first } = await doSetup();
    const changed = await http()
      .put('/api/settings/password')
      .set('Origin', ORIGIN)
      .set('Cookie', first)
      .send({ oldPassword: PASSWORD, newPassword: 'another long password' })
      .expect(200);
    const cookie = cookieOf(changed);
    await http().post('/api/lock').set('Cookie', cookie).expect(200);
    const signIn = await http()
      .post('/api/auth/sign-in/email')
      .set('Origin', ORIGIN)
      .send({ email: EMAIL, password: 'another long password' })
      .expect(200);
    const cookie2 = cookieOf(signIn);
    await http().post('/api/unlock').set('Cookie', cookie2).send({ password: PASSWORD }).expect(401);
    await http().post('/api/unlock').set('Cookie', cookie2).send({ password: 'another long password' }).expect(200);
    await http().delete('/api/vault').set('Origin', ORIGIN).set('Cookie', cookie2).expect(200);
    expect((await http().get('/api/status')).body).toEqual({ state: 'setup' });
  });

  it('chat without an API key reports it over SSE', async () => {
    const { cookie } = await doSetup();
    const r = await http().post('/api/chat/messages').set('Cookie', cookie).send({ text: 'hi' }).expect(200);
    expect(r.text).toContain('ANTHROPIC_API_KEY');
  });
});
