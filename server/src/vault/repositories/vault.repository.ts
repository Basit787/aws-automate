import type { VaultFile } from '../lib/vault-crypto.js';

export abstract class VaultRepository {
  abstract read(): Promise<VaultFile | null>;
  abstract write(file: VaultFile): Promise<void>;
  abstract remove(): Promise<void>;
  abstract exists(): boolean;
}
