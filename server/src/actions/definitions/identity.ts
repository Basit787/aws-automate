import { z } from 'zod';
import type { Action } from '../types.js';

export const identityActions: Action[] = [
  {
    id: 'get_permissions',
    service: 'iam',
    level: 'view',
    mutating: false,
    alwaysAvailable: true,
    provider: 'any',
    description: 'Return what the stored cloud credentials are allowed to do, per service (view/create/edit/delete).',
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
    provider: 'any',
    description: 'Return the cloud (aws or azure), account or subscription, identity, masked key or client ID and current region.',
    inputSchema: z.object({}),
    iamActions: [],
    async read(_input, ctx) {
      return ctx.info.whoami();
    },
  },
];
