import { CATALOG, servicesFor } from '../catalog.js';
import type { PermissionMap } from '../lib/derive.js';

import type { PermissionsResponse } from '../types/permissions.types.js';

export type PermissionsResponseDto = PermissionsResponse;

export const toPermissionsDto = (map: PermissionMap): PermissionsResponseDto => ({
  map,
  catalog: Object.fromEntries(servicesFor(map.provider ?? 'aws').map((id) => [id, { name: CATALOG[id].name, hasPage: CATALOG[id].hasPage }])),
});
