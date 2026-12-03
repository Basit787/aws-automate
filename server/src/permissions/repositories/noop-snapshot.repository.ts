import { SnapshotRepository } from './snapshot.repository.js';

export class NoopSnapshotRepository extends SnapshotRepository {
  async save(): Promise<void> {
    return;
  }
}
