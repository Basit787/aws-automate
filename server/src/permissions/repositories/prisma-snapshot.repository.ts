import type { PrismaClient } from '@prisma/client';
import type { PermissionMap } from '../lib/derive.js';
import { SnapshotRepository } from './snapshot.repository.js';

export class PrismaSnapshotRepository extends SnapshotRepository {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async save(map: PermissionMap, accountId: string): Promise<void> {
    await this.prisma.permissionSnapshot.create({
      data: { accountId, identityArn: map.identity.arn, source: map.source, map: map as unknown as object },
    });
  }
}
