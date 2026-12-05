import { SearchIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const athenaSpec: ServiceSpec = {
  icon: SearchIcon,
  ...listOnly('Athena workgroups', ['name', 'state', 'created']),
  create: [
    {
      actionId: 'athena_create_work_group',
      label: 'Create workgroup',
      level: 'create',
      fields: [
        { name: 'name', label: 'Workgroup name', type: 'text' },
        {
          name: 'outputLocation',
          label: 'Query results location',
          type: 'text',
          optional: true,
          placeholder: 's3://my-bucket/athena/',
        },
      ],
    },
  ],
  row: [
    {
      actionId: 'athena_delete_work_group',
      label: 'Delete',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ name: r.name }),
      when: (r) => r.name !== 'primary',
    },
  ],
};
