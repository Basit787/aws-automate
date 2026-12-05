import { UsersIcon } from 'lucide-react';

import { listOnly } from './list-only';
import type { ServiceSpec } from './types';

export const iamSpec: ServiceSpec = {
  icon: UsersIcon,
  ...listOnly('IAM users, roles and groups', [
    'kind',
    'name',
    'arn',
    'created',
  ]),
  create: [
    {
      actionId: 'iam_create_user',
      label: 'Create user',
      level: 'create',
      fields: [
        { name: 'name', label: 'User name', type: 'text' },
        {
          name: 'policyArn',
          label: 'Managed policy ARN',
          type: 'text',
          optional: true,
          placeholder: 'arn:aws:iam::aws:policy/ReadOnlyAccess',
        },
        {
          name: 'group',
          label: 'Add to group',
          type: 'text',
          optional: true,
        },
      ],
    },
    {
      actionId: 'iam_create_role',
      label: 'Create role',
      level: 'create',
      fields: [
        { name: 'name', label: 'Role name', type: 'text' },
        {
          name: 'trustedService',
          label: 'Used by',
          type: 'select',
          options: [
            'lambda.amazonaws.com',
            'ecs-tasks.amazonaws.com',
            'ec2.amazonaws.com',
          ],
          default: 'lambda.amazonaws.com',
        },
        {
          name: 'policyArn',
          label: 'Managed policy ARN',
          type: 'text',
          optional: true,
          placeholder:
            'arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole',
        },
      ],
    },
    {
      actionId: 'iam_create_group',
      label: 'Create group',
      level: 'create',
      fields: [
        { name: 'name', label: 'Group name', type: 'text' },
        {
          name: 'policyArn',
          label: 'Managed policy ARN',
          type: 'text',
          optional: true,
        },
      ],
    },
  ],
  row: [
    {
      actionId: 'iam_attach_policy',
      label: 'Attach policy',
      level: 'edit',
      fields: [
        {
          name: 'policyArn',
          label: 'Managed policy ARN',
          type: 'text',
          placeholder: 'arn:aws:iam::aws:policy/ReadOnlyAccess',
        },
      ],
      fromRow: (r) => ({ kind: r.kind, name: r.name }),
      when: (r) => !!r.kind,
    },
    {
      actionId: 'iam_delete_user',
      label: 'Delete',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ name: r.name }),
      when: (r) => r.kind === 'user',
    },
    {
      actionId: 'iam_delete_role',
      label: 'Delete',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ name: r.name }),
      when: (r) =>
        r.kind === 'role' && !String(r.name).startsWith('AWSServiceRole'),
    },
    {
      actionId: 'iam_delete_group',
      label: 'Delete',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ name: r.name }),
      when: (r) => r.kind === 'group',
    },
  ],
};
