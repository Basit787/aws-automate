import type { PermissionMap } from '../lib/derive.js';

export abstract class SnapshotRepository {
  abstract save(map: PermissionMap, accountId: string): Promise<void>;
}
