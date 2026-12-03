import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';

export type KdfParams = { name: 'scrypt'; N: number; r: number; p: number };

export type VaultFile = {
  version: 1;
  kdf: KdfParams;
  salt: string;
  iv: string;
  authTag: string;
  ciphertext: string;
};

export const DEFAULT_KDF: KdfParams = { name: 'scrypt', N: 2 ** 17, r: 8, p: 1 };

export class WrongPasswordError extends Error {
  constructor() {
    super('Wrong master password');
  }
}

function deriveKey(password: string, salt: Buffer, kdf: KdfParams): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      32,
      { N: kdf.N, r: kdf.r, p: kdf.p, maxmem: 256 * kdf.N * kdf.r },
      (err, key) => (err ? reject(err) : resolve(key)),
    );
  });
}

export async function encryptSecrets<T>(
  secrets: T,
  password: string,
  kdf: KdfParams = DEFAULT_KDF,
): Promise<VaultFile> {
  const salt = randomBytes(16);
  const iv = randomBytes(12);
  const key = await deriveKey(password, salt, kdf);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(secrets), 'utf8'),
    cipher.final(),
  ]);
  key.fill(0);
  return {
    version: 1,
    kdf,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    authTag: cipher.getAuthTag().toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  };
}

export async function decryptSecrets<T = unknown>(file: VaultFile, password: string): Promise<T> {
  const key = await deriveKey(password, Buffer.from(file.salt, 'base64'), file.kdf);
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(file.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(file.authTag, 'base64'));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(file.ciphertext, 'base64')),
      decipher.final(),
    ]);
    return JSON.parse(plain.toString('utf8')) as T;
  } catch {
    throw new WrongPasswordError();
  } finally {
    key.fill(0);
  }
}

export async function writeVaultFile(path: string, file: VaultFile): Promise<void> {
  const tmp = `${path}.${randomBytes(4).toString('hex')}.tmp`;
  await writeFile(tmp, JSON.stringify(file, null, 2), { mode: 0o600 });
  await rename(tmp, path);
}

export async function readVaultFile(path: string): Promise<VaultFile | null> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as VaultFile;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw e;
  }
}
