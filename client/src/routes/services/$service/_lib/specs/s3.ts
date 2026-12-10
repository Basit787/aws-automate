import { ArchiveIcon } from 'lucide-react';

import type { ServiceSpec } from './types';

export const s3Spec: ServiceSpec = {
  icon: ArchiveIcon,
  title: 'S3 buckets',
  columns: ['name', 'created'],
  create: [
    {
      actionId: 's3_create_bucket',
      label: 'Create bucket',
      level: 'create',
      fields: [
        {
          name: 'bucket',
          label: 'Bucket name',
          type: 'text',
          placeholder: 'my-app-logs-123',
        },
      ],
      extras: [
        { kind: 'bucketGrant', name: 'grant', label: 'Give a role access' },
      ],
    },
  ],
  row: [
    {
      actionId: 's3_set_versioning',
      label: 'Versioning',
      level: 'edit',
      fields: [
        {
          name: 'enabled',
          label: 'Enable versioning',
          type: 'checkbox',
          default: true,
        },
      ],
      fromRow: (r) => ({ bucket: r.name }),
    },
    {
      actionId: 's3_empty_bucket',
      label: 'Empty',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ bucket: r.name }),
    },
    {
      actionId: 's3_delete_bucket',
      label: 'Delete',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ bucket: r.name }),
    },
  ],
};
