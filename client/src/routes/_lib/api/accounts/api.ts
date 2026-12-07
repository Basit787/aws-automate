import { api } from '@/lib/api-client';
import { toApiError } from '@/lib/api-error';
import type { Provider, VaultState } from '@/types';

export type AddAccountInput = {
  provider: Provider;
  tenantId?: string;
  subscriptionId?: string;
  name: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  endpointUrl?: string;
};

export type UpdateAccountInput = {
  id: string;
  name?: string;
  region?: string;
  endpointUrl?: string;
};

export type ReplaceKeysInput = {
  id: string;
  accessKeyId: string;
  secretAccessKey: string;
};

export const addAccount = async (
  input: AddAccountInput,
): Promise<VaultState> => {
  try {
    const data = await api.post<VaultState>('/accounts', input);
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not add the account');
  }
};

export const updateAccount = async ({
  id,
  ...input
}: UpdateAccountInput): Promise<VaultState> => {
  try {
    const data = await api.patch<VaultState>(`/accounts/${id}`, input);
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not update the account');
  }
};

export const replaceAccountKeys = async ({
  id,
  ...input
}: ReplaceKeysInput): Promise<VaultState> => {
  try {
    const data = await api.put<VaultState>(`/accounts/${id}/keys`, input);
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not replace the keys');
  }
};

export const activateAccount = async (id: string): Promise<VaultState> => {
  try {
    const data = await api.post<VaultState>(`/accounts/${id}/activate`);
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not switch the account');
  }
};

export const removeAccount = async (id: string): Promise<VaultState> => {
  try {
    const data = await api.delete<VaultState>(`/accounts/${id}`);
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not remove the account');
  }
};
