import { mkdtemp, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  DEFAULT_KDF,
  WrongPasswordError,
  decryptSecrets,
  encryptSecrets,
  readVaultFile,
  writeVaultFile,
} from './vault-crypto.js';

const FAST = { name: 'scrypt' as const, N: 2 ** 14, r: 8, p: 1 };
const secrets = { accessKeyId: 'AKIAABCDEFGHIJKLMNOP', secretAccessKey: 'super/secret+key/value1234567890abcd', region: 'ap-south-1' };

describe('vault crypto', () => {
  it('uses scrypt N=2^17 by default', () => {
    expect(DEFAULT_KDF).toEqual({ name: 'scrypt', N: 2 ** 17, r: 8, p: 1 });
  });

  it('round-trips secrets', async () => {
    const f = await encryptSecrets(secrets, 'correct horse battery', FAST);
    expect(await decryptSecrets(f, 'correct horse battery')).toEqual(secrets);
  });

  it('wrong password throws WrongPasswordError', async () => {
    const f = await encryptSecrets(secrets, 'correct horse battery', FAST);
    await expect(decryptSecrets(f, 'wrong password!!')).rejects.toBeInstanceOf(WrongPasswordError);
  });

  it('tampered ciphertext throws WrongPasswordError', async () => {
    const f = await encryptSecrets(secrets, 'correct horse battery', FAST);
    const buf = Buffer.from(f.ciphertext, 'base64');
    buf[0] ^= 1;
    await expect(decryptSecrets({ ...f, ciphertext: buf.toString('base64') }, 'correct horse battery')).rejects.toBeInstanceOf(
      WrongPasswordError,
    );
  });

  it('two encryptions differ (random salt and iv)', async () => {
    const a = await encryptSecrets(secrets, 'correct horse battery', FAST);
    const b = await encryptSecrets(secrets, 'correct horse battery', FAST);
    expect(a.salt).not.toBe(b.salt);
    expect(a.iv).not.toBe(b.iv);
    expect(a.ciphertext).not.toBe(b.ciphertext);
  });

  it('writes the file with mode 0600 and never in plaintext', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'aa-test-'));
    const p = path.join(dir, 'vault.json');
    await writeVaultFile(p, await encryptSecrets(secrets, 'correct horse battery', FAST));
    expect((await stat(p)).mode & 0o777).toBe(0o600);
    const raw = await readFile(p, 'utf8');
    expect(raw).not.toContain(secrets.secretAccessKey);
    expect(raw).not.toContain(secrets.accessKeyId);
    expect(await readVaultFile(p)).not.toBeNull();
    expect(await readVaultFile(path.join(dir, 'missing.json'))).toBeNull();
  });
});
