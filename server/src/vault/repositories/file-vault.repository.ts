import { existsSync } from 'node:fs';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { type VaultFile, readVaultFile, writeVaultFile } from '../lib/vault-crypto.js';
import { VaultRepository } from './vault.repository.js';

export class FileVaultRepository extends VaultRepository {
  constructor(private readonly dataDir: string) {
    super();
  }

  private get file(): string {
    return path.join(this.dataDir, 'vault.json');
  }

  exists(): boolean {
    return existsSync(this.file);
  }

  read(): Promise<VaultFile | null> {
    return readVaultFile(this.file);
  }

  async write(file: VaultFile): Promise<void> {
    await mkdir(this.dataDir, { recursive: true, mode: 0o700 });
    await writeVaultFile(this.file, file);
  }

  async remove(): Promise<void> {
    try {
      await unlink(this.file);
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw e;
      }
    }
  }
}
