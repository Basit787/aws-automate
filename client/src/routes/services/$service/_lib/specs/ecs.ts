import { BoxesIcon } from 'lucide-react';

import type { ServiceSpec } from './types';

export const ecsSpec: ServiceSpec = {
  icon: BoxesIcon,
  title: 'ECS clusters and services',
  columns: [
    'cluster',
    'service',
    'status',
    'desired',
    'running',
    'taskDefinition',
  ],
  create: [
    {
      actionId: 'ecs_deploy_github',
      label: 'Deploy from GitHub',
      level: 'create',
      fields: [
        {
          name: 'repoUrl',
          label: 'Public GitHub repo URL',
          type: 'text',
          placeholder: 'https://github.com/owner/repo',
          hint: 'needs a Dockerfile at the root',
        },
        {
          name: 'branch',
          label: 'Branch',
          type: 'text',
          optional: true,
          hint: 'default branch if empty',
        },
        {
          name: 'containerPort',
          label: 'Container port',
          type: 'number',
          default: 3000,
        },
        {
          name: 'cpu',
          label: 'CPU units',
          type: 'select',
          options: ['256', '512', '1024', '2048', '4096'],
          default: '256',
        },
        {
          name: 'memory',
          label: 'Memory (MB)',
          type: 'select',
          options: ['512', '1024', '2048', '3072', '4096', '8192'],
          default: '512',
        },
        {
          name: 'cluster',
          label: 'Cluster',
          type: 'text',
          default: 'aa-default',
        },
      ],
      extras: [
        {
          kind: 'role',
          name: 'taskRole',
          label: 'Task role',
          trustedService: 'ecs-tasks.amazonaws.com',
          suggested: [
            'arn:aws:iam::aws:policy/AmazonS3ReadOnlyAccess',
            'arn:aws:iam::aws:policy/AmazonS3FullAccess',
            'arn:aws:iam::aws:policy/AmazonDynamoDBFullAccess',
            'arn:aws:iam::aws:policy/AmazonSQSFullAccess',
            'arn:aws:iam::aws:policy/AmazonSNSFullAccess',
            'arn:aws:iam::aws:policy/CloudWatchLogsFullAccess',
          ],
          preselected: [],
        },
        {
          kind: 'secret',
          name: 'secret',
          label: 'Secret for env vars',
          hint: 'each key becomes an env var in the container',
        },
      ],
    },
    {
      actionId: 'ecs_create_cluster',
      label: 'Create cluster',
      level: 'create',
      fields: [{ name: 'name', label: 'Cluster name', type: 'text' }],
    },
  ],
  row: [
    {
      actionId: 'ecs_scale_service',
      label: 'Scale',
      level: 'edit',
      fields: [
        {
          name: 'desiredCount',
          label: 'Desired tasks',
          type: 'number',
          default: 1,
        },
      ],
      fromRow: (r) => ({ cluster: r.cluster, service: r.service }),
      when: (r) => !!r.service,
    },
    {
      actionId: 'ecs_redeploy',
      label: 'Redeploy',
      level: 'edit',
      fields: [],
      fromRow: (r) => ({ cluster: r.cluster, service: r.service }),
      when: (r) => !!r.service,
    },
    {
      actionId: 'ecs_delete_service',
      label: 'Delete service',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ cluster: r.cluster, service: r.service }),
      when: (r) => !!r.service,
    },
    {
      actionId: 'ecs_delete_cluster',
      label: 'Delete cluster',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ name: r.cluster }),
      when: (r) => !r.service,
    },
  ],
};
