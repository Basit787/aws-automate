import { BellIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const snsSpec: ServiceSpec = {
  icon: BellIcon,
  ...listOnly('SNS topics', ['name', 'arn']),
  create: [
    {
      actionId: 'sns_create_topic',
      label: 'Create topic',
      level: 'create',
      fields: [{ name: 'name', label: 'Topic name', type: 'text' }],
    },
  ],
  row: [
    {
      actionId: 'sns_delete_topic',
      label: 'Delete',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ arn: r.arn }),
    },
  ],
};
