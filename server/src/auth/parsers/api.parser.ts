import { toVaultStateDto } from '../../vault/parsers/api.parser.js';
import type { VaultService } from '../../vault/vault.service.js';
import type { StatusDto } from '../dto/status.dto.js';
import type { AppState, AppUser } from '../types/auth.types.js';

export const toStatusDto = (state: AppState, user: AppUser | null, vault: VaultService, rootWarning?: boolean): StatusDto => {
  if (state !== 'unlocked') {
    return { state, ...(user ? { user } : {}) };
  }
  return { state, ...(user ? { user } : {}), ...toVaultStateDto(vault, rootWarning) };
};
