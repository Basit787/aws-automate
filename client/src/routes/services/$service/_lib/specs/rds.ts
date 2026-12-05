import { DatabaseIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const rdsSpec: ServiceSpec = {
  ...listOnly('RDS databases', ['id', 'engine', 'status', 'class', 'endpoint']),
  icon: DatabaseIcon,
};
