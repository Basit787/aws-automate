import { api } from '@/lib/api-client';
import { toApiError } from '@/lib/api-error';
import type { Status } from '@/types';

export const getStatus = async (): Promise<Status> => {
  try {
    const data = await api.get<Status>('/status');
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not reach the local server');
  }
};

export const lock = async (): Promise<Status> => {
  try {
    const data = await api.post<Status>('/lock');
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not lock');
  }
};
