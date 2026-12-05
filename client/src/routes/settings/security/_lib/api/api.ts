import { api } from '@/lib/api-client';
import { toApiError } from '@/lib/api-error';
import type { Status } from '@/types';

export type ChangePasswordInput = { oldPassword: string; newPassword: string };

export const changePassword = async (
  input: ChangePasswordInput,
): Promise<{ ok: boolean }> => {
  try {
    const data = await api.put<{ ok: boolean }>('/settings/password', input);
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not change the master password');
  }
};

export const deleteVault = async (): Promise<Status> => {
  try {
    const data = await api.delete<Status>('/vault');
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not delete the stored keys');
  }
};
