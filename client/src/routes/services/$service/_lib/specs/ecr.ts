import { PackageIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const ecrSpec: ServiceSpec = {
  ...listOnly('ECR repositories', ['name', 'uri', 'created']),
  icon: PackageIcon,
};
