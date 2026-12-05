import { isAxiosError } from 'axios';

import { api } from '@/lib/api-client';
import { toApiError } from '@/lib/api-error';

export type SignInInput = {
  email: string;
  password: string;
};

export const signIn = async (input: SignInInput): Promise<void> => {
  try {
    await api.post('/auth/sign-in/email', input);
  } catch (error) {
    if (isAxiosError<{ message?: string }>(error) && error.response) {
      throw toApiError(
        new Error(error.response.data?.message ?? 'Wrong email or password'),
        'Could not sign in',
      );
    }
    throw toApiError(error, 'Could not sign in');
  }
};
