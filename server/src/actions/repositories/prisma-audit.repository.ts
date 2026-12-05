import type { PrismaClient } from '@prisma/client';
import { scrub } from '../../aws/lib/scrub.js';
import { type AuditEntryInput, AuditRepository } from './audit.repository.js';

export class PrismaAuditRepository extends AuditRepository {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async append(entry: AuditEntryInput): Promise<void> {
    await this.prisma.auditEntry.create({ data: { ...entry, cmd: entry.cmd.map((a) => scrub(a)) } });
  }
}
