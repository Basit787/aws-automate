import type { PrismaClient } from '@prisma/client';
import type { VaultFile } from '../lib/vault-crypto.js';
import { VaultRepository } from './vault.repository.js';

export class PrismaVaultRepository extends VaultRepository {
  private present = false;

  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async load(): Promise<void> {
    this.present = (await this.prisma.vault.count({ where: { id: 'default' } })) > 0;
  }

  exists(): boolean {
    return this.present;
  }

  async read(): Promise<VaultFile | null> {
    const row = await this.prisma.vault.findUnique({ where: { id: 'default' } });
    return row ? (row.data as unknown as VaultFile) : null;
  }

  async write(file: VaultFile): Promise<void> {
    const data = file as unknown as object;
    await this.prisma.vault.upsert({ where: { id: 'default' }, create: { id: 'default', data }, update: { data } });
    this.present = true;
  }

  async remove(): Promise<void> {
    await this.prisma.vault.deleteMany({ where: { id: 'default' } });
    this.present = false;
  }
}
