import { RouteIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const route53Spec: ServiceSpec = {
  ...listOnly('Route 53 hosted zones', ['name', 'id', 'records', 'private']),
  icon: RouteIcon,
};
