import { api } from '@/lib/api-client';
import { toApiError } from '@/lib/api-error';
import type { Status } from '@/types';

export const unlock = async (password: string): Promise<Status> => {
  try {
    const data = await api.post<Status>('/unlock', { password });
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not unlock');
  }
};
