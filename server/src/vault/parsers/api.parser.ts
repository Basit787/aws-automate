import { maskKeyId, providerOf } from '../../aws/types.js';
import type { VaultStateDto } from '../dto/status.dto.js';
import type { AccountView } from '../types/vault.types.js';
import type { VaultService } from '../vault.service.js';

export const toAccountViews = (vault: VaultService): AccountView[] =>
  vault.accounts().map((a) => ({
    id: a.id,
    name: a.name,
    provider: providerOf(a),
    tenantId: a.tenantId ?? null,
    subscriptionId: a.subscriptionId ?? null,
    maskedKeyId: maskKeyId(a.accessKeyId),
    region: a.region,
    endpointUrl: a.endpointUrl ?? null,
    identity: vault.identityFor(a.id),
    active: a.id === vault.activeAccountId(),
  }));

export const toVaultStateDto = (vault: VaultService, rootWarning?: boolean): VaultStateDto => {
  const active = vault.activeAccount();
  return {
    activeAccountId: active.id,
    accountName: active.name,
    provider: providerOf(active),
    identity: vault.identity(),
    maskedKeyId: maskKeyId(active.accessKeyId),
    region: active.region,
    accounts: toAccountViews(vault),
    ...(rootWarning === undefined ? {} : { rootWarning }),
  };
};
