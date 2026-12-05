import { CATALOG } from '../catalog.js';
import type { PermissionMap } from '../lib/derive.js';

import type { PermissionsResponse } from '../types/permissions.types.js';

export type PermissionsResponseDto = PermissionsResponse;

export const toPermissionsDto = (map: PermissionMap): PermissionsResponseDto => ({
  map,
  catalog: Object.fromEntries(Object.entries(CATALOG).map(([id, c]) => [id, { name: c.name, hasPage: c.hasPage }])),
});
