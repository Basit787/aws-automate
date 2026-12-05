import { InboxIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const sqsSpec: ServiceSpec = {
  icon: InboxIcon,
  ...listOnly('SQS queues', ['name', 'url']),
  create: [
    {
      actionId: 'sqs_create_queue',
      label: 'Create queue',
      level: 'create',
      fields: [
        { name: 'name', label: 'Queue name', type: 'text' },
        {
          name: 'fifo',
          label: 'FIFO queue',
          type: 'checkbox',
          default: false,
        },
      ],
    },
  ],
  row: [
    {
      actionId: 'sqs_delete_queue',
      label: 'Delete',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ name: r.name }),
    },
  ],
};
