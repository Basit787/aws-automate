import { SlidersHorizontalIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const ssmSpec: ServiceSpec = {
  icon: SlidersHorizontalIcon,
  ...listOnly('SSM parameters', ['name', 'type', 'modified']),
  create: [
    {
      actionId: 'ssm_put_parameter',
      label: 'Create parameter',
      level: 'create',
      fields: [
        {
          name: 'name',
          label: 'Parameter name',
          type: 'text',
          placeholder: '/app/config/url',
        },
        {
          name: 'value',
          label: 'Value',
          type: 'text',
          hint: 'Plain text, shown in the plan. Use Secrets Manager for secrets.',
        },
      ],
    },
  ],
  row: [
    {
      actionId: 'ssm_delete_parameter',
      label: 'Delete',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ name: r.name }),
    },
  ],
};
