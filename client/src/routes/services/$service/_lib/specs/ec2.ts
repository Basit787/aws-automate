import { ServerIcon } from 'lucide-react';

import type { ServiceSpec } from './types';

export const ec2Spec: ServiceSpec = {
  icon: ServerIcon,
  title: 'EC2 instances',
  columns: ['id', 'name', 'state', 'type', 'publicIp', 'launched'],
  create: [
    {
      actionId: 'ec2_launch_instance',
      label: 'Launch instance',
      level: 'create',
      fields: [
        { name: 'name', label: 'Name', type: 'text', placeholder: 'web-1' },
        {
          name: 'instanceType',
          label: 'Instance type',
          type: 'text',
          default: 't3.micro',
        },
        { name: 'count', label: 'Count', type: 'number', default: 1 },
        {
          name: 'keyName',
          label: 'Key pair name',
          type: 'text',
          optional: true,
          hint: 'optional, for SSH',
        },
      ],
      extras: [
        {
          kind: 'role',
          name: 'role',
          label: 'IAM role (instance profile)',
          trustedService: 'ec2.amazonaws.com',
          suggested: [
            'arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore',
            'arn:aws:iam::aws:policy/CloudWatchAgentServerPolicy',
            'arn:aws:iam::aws:policy/AmazonS3ReadOnlyAccess',
            'arn:aws:iam::aws:policy/AmazonS3FullAccess',
            'arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryReadOnly',
          ],
          preselected: ['arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore'],
        },
      ],
    },
  ],
  row: [
    {
      actionId: 'ec2_start_instances',
      label: 'Start',
      level: 'edit',
      fields: [],
      fromRow: (r) => ({ ids: [r.id] }),
      when: (r) => r.state === 'stopped',
    },
    {
      actionId: 'ec2_stop_instances',
      label: 'Stop',
      level: 'edit',
      fields: [],
      fromRow: (r) => ({ ids: [r.id] }),
      when: (r) => r.state === 'running',
    },
    {
      actionId: 'ec2_reboot_instances',
      label: 'Reboot',
      level: 'edit',
      fields: [],
      fromRow: (r) => ({ ids: [r.id] }),
      when: (r) => r.state === 'running',
    },
    {
      actionId: 'ec2_terminate_instances',
      label: 'Terminate',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ ids: [r.id] }),
      when: (r) => r.state !== 'terminated',
    },
  ],
};
