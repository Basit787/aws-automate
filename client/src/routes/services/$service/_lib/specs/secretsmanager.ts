import { KeyRoundIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const secretsmanagerSpec: ServiceSpec = {
  icon: KeyRoundIcon,
  ...listOnly('Secrets Manager secrets', ['name', 'arn', 'changed']),
  create: [
    {
      actionId: 'secretsmanager_create_secret',
      label: 'Create secret',
      level: 'create',
      fields: [
        { name: 'name', label: 'Secret name', type: 'text' },
        {
          name: 'description',
          label: 'Description',
          type: 'text',
          optional: true,
        },
      ],
      extras: [{ kind: 'keyValues', name: 'values', label: 'Key/value pairs' }],
    },
  ],
  row: [
    {
      actionId: 'secretsmanager_delete_secret',
      label: 'Delete',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ name: r.name }),
    },
  ],
};
