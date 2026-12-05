import { ActivityIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const cloudwatchSpec: ServiceSpec = {
  icon: ActivityIcon,
  ...listOnly('CloudWatch log groups', [
    'name',
    'retentionDays',
    'storedBytes',
  ]),
  create: [
    {
      actionId: 'logs_create_log_group',
      label: 'Create log group',
      level: 'create',
      fields: [
        {
          name: 'name',
          label: 'Log group name',
          type: 'text',
          placeholder: '/app/api',
        },
      ],
    },
  ],
  row: [
    {
      actionId: 'logs_delete_log_group',
      label: 'Delete',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ name: r.name }),
    },
  ],
};
