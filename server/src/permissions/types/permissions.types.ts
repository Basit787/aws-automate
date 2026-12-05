import type { PermissionMap } from '../lib/derive.js';

export type CatalogEntryView = {
  name: string;
  hasPage: boolean;
};

export type CatalogView = Record<string, CatalogEntryView>;

export type PermissionsResponse = {
  map: PermissionMap;
  catalog: CatalogView;
};
