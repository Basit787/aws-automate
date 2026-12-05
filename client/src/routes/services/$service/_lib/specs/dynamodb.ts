import { TableIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const dynamodbSpec: ServiceSpec = {
  icon: TableIcon,
  ...listOnly('DynamoDB tables', ['name']),
  create: [
    {
      actionId: 'dynamodb_create_table',
      label: 'Create table',
      level: 'create',
      fields: [
        { name: 'name', label: 'Table name', type: 'text' },
        {
          name: 'partitionKey',
          label: 'Partition key',
          type: 'text',
          default: 'id',
        },
        {
          name: 'keyType',
          label: 'Key type',
          type: 'select',
          options: ['S', 'N'],
          default: 'S',
        },
      ],
    },
  ],
  row: [
    {
      actionId: 'dynamodb_delete_table',
      label: 'Delete',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ name: r.name }),
    },
  ],
};
