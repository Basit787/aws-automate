import { api } from '@/lib/api-client';
import { toApiError } from '@/lib/api-error';
import type { Catalog, PermissionMap } from '@/types';

export type PermissionsResponse = { map: PermissionMap; catalog: Catalog };

export const getPermissions = async (): Promise<PermissionsResponse> => {
  try {
    const data = await api.get<PermissionsResponse>('/permissions');
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not check your permissions');
  }
};

export const refreshPermissions = async (): Promise<PermissionsResponse> => {
  try {
    const data = await api.post<PermissionsResponse>('/permissions/refresh');
    return data;
  } catch (error) {
    throw toApiError(error, 'Could not refresh your permissions');
  }
};
