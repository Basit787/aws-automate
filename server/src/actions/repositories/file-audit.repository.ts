import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { scrub } from '../../aws/lib/scrub.js';
import { type AuditEntryInput, AuditRepository } from './audit.repository.js';

export class FileAuditRepository extends AuditRepository {
  constructor(private readonly dataDir: string) {
    super();
  }

  async append(entry: AuditEntryInput): Promise<void> {
    await mkdir(this.dataDir, { recursive: true, mode: 0o700 });
    const line = JSON.stringify({ ts: new Date().toISOString(), ...entry, cmd: entry.cmd.map((a) => scrub(a)) });
    await appendFile(path.join(this.dataDir, 'audit.log'), `${line}\n`, { mode: 0o600 });
  }
}
