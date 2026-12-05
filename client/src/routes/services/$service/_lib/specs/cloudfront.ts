import { GlobeIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const cloudfrontSpec: ServiceSpec = {
  ...listOnly('CloudFront distributions', [
    'id',
    'domain',
    'status',
    'enabled',
  ]),
  icon: GlobeIcon,
};
