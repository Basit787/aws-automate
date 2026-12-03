import { z } from 'zod';
import type { Action } from '../types.js';

export const identityActions: Action[] = [
  {
    id: 'get_permissions',
    service: 'iam',
    level: 'view',
    mutating: false,
    alwaysAvailable: true,
    description: 'Return what the stored AWS keys are allowed to do, per service (view/create/edit/delete).',
    inputSchema: z.object({}),
    iamActions: [],
    async read(_input, ctx) {
      return ctx.info.permissionSummary();
    },
  },
  {
    id: 'whoami',
    service: 'iam',
    level: 'view',
    mutating: false,
    alwaysAvailable: true,
    description: 'Return the AWS account, identity ARN, masked access key and current region.',
    inputSchema: z.object({}),
    iamActions: [],
    async read(_input, ctx) {
      return ctx.info.whoami();
    },
  },
];
