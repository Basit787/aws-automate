export type Identity = { account: string; arn: string; type: 'user' | 'root' };

export type Provider = 'aws' | 'azure';

export type AppUser = {
  id: string;
  name: string;
  email: string;
};

export type AccountView = {
  id: string;
  name: string;
  provider: Provider;
  tenantId: string | null;
  subscriptionId: string | null;
  maskedKeyId: string;
  region: string;
  endpointUrl: string | null;
  identity: Identity | null;
  active: boolean;
};

export type VaultState = {
  activeAccountId: string;
  accountName: string;
  provider: Provider;
  identity: Identity | null;
  maskedKeyId: string;
  region: string;
  accounts: AccountView[];
  rootWarning?: boolean;
};

export type UnlockedStatus = VaultState & {
  state: 'unlocked';
  user?: AppUser;
};

export type Status =
  | { state: 'setup' }
  | { state: 'signed_out' }
  | { state: 'locked'; user?: AppUser }
  | { state: 'needs_account'; user?: AppUser }
  | UnlockedStatus;
