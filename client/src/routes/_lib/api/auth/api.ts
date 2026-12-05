import { api } from '@/lib/api-client';
import { toApiError } from '@/lib/api-error';

export const signOut = async (): Promise<void> => {
  try {
    await api.post('/auth/sign-out', {});
  } catch (error) {
    throw toApiError(error, 'Could not sign out');
  }
};
