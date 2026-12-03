import type { Level, ServiceId } from '../../permissions/catalog.js';

export type ActionSummary = {
  id: string;
  service: ServiceId;
  level: Level;
  mutating: boolean;
  description: string;
};
