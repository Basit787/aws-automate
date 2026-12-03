import type { Secrets } from '../../aws/types.js';

export type VaultState = 'setup' | 'locked' | 'unlocked';

export type IdentityType = 'user' | 'root';

export type IdentityView = {
  account: string;
  arn: string;
  type: IdentityType;
};

export type StoredAccount = Secrets & {
  id: string;
  name: string;
};

export type VaultContents = {
  version: 2;
  accounts: StoredAccount[];
  activeAccountId: string;
};

export type VaultEvent = {
  type: 'unlock' | 'activate' | 'keys' | 'remove' | 'region';
  accountId: string;
};

export type AccountView = {
  id: string;
  name: string;
  maskedKeyId: string;
  region: string;
  endpointUrl: string | null;
  identity: IdentityView | null;
  active: boolean;
};

export type AddAccountInput = {
  name: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  endpointUrl?: string;
};

export type UpdateAccountInput = {
  name?: string;
  region?: string;
  endpointUrl?: string;
};

export type ReplaceKeysInput = {
  accessKeyId: string;
  secretAccessKey: string;
};

export type VaultStateResponse = {
  activeAccountId: string;
  accountName: string;
  identity: IdentityView | null;
  maskedKeyId: string;
  region: string;
  accounts: AccountView[];
  rootWarning?: boolean;
};
