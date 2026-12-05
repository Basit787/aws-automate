import { WavesIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const kinesisSpec: ServiceSpec = {
  icon: WavesIcon,
  ...listOnly('Kinesis streams', ['name']),
  create: [
    {
      actionId: 'kinesis_create_stream',
      label: 'Create stream',
      level: 'create',
      fields: [
        { name: 'name', label: 'Stream name', type: 'text' },
        { name: 'shards', label: 'Shards', type: 'number', default: 1 },
      ],
    },
  ],
  row: [
    {
      actionId: 'kinesis_delete_stream',
      label: 'Delete',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ name: r.name }),
    },
  ],
};
