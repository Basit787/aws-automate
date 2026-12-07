import type { Provider } from '../../aws/types.js';
import type { AccountView, IdentityView } from '../../vault/types/vault.types.js';

export type AppState = 'setup' | 'signed_out' | 'locked' | 'needs_account' | 'unlocked';

export type AppUser = {
  id: string;
  name: string;
  email: string;
};

export type SetupInput = {
  name: string;
  email: string;
  password: string;
};

export type UnlockInput = {
  password: string;
};

export type ChangePasswordInput = {
  oldPassword: string;
  newPassword: string;
};

export type StatusResponse = {
  state: AppState;
  user?: AppUser;
  activeAccountId?: string;
  accountName?: string;
  provider?: Provider;
  identity?: IdentityView | null;
  maskedKeyId?: string;
  region?: string;
  accounts?: AccountView[];
  rootWarning?: boolean;
};
