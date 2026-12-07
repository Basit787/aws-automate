import type { Identity, Provider } from './auth';

export type Level = 'view' | 'create' | 'edit' | 'delete';

export type Decision = 'allowed' | 'denied' | 'unknown';

export type ServiceId = string;

export type PermissionMap = {
  provider: Provider;
  identity: Identity;
  source: 'simulated' | 'probed' | 'root';
  services: Record<ServiceId, Record<Level, Decision>>;
  actions: Record<string, Decision>;
  refreshedAt: string;
};

export type Catalog = Record<ServiceId, { name: string; hasPage: boolean }>;
