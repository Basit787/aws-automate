import { z } from 'zod';
import { awsRead, write } from '../lib/helpers.js';
import { type Action, ActionError, type ActionCtx } from '../types.js';

const ecsName = z.string().regex(/^[A-Za-z0-9_-]{1,255}$/, 'letters, digits, _ - only');

type ClusterInfo = { clusterName: string; status: string; runningTasksCount: number; activeServicesCount: number };
type ServiceInfo = {
  serviceName: string;
  status: string;
  desiredCount: number;
  runningCount: number;
  taskDefinition: string;
};

export async function describeCluster(ctx: ActionCtx, name: string): Promise<ClusterInfo | undefined> {
  const out = await awsRead<{ clusters?: ClusterInfo[] }>(ctx, ['ecs', 'describe-clusters', '--clusters', name]);
  return out.clusters?.find((c) => c.status === 'ACTIVE');
}

export async function describeService(ctx: ActionCtx, cluster: string, service: string): Promise<ServiceInfo | undefined> {
  const out = await awsRead<{ services?: ServiceInfo[] }>(ctx, [
    'ecs',
    'describe-services',
    '--cluster',
    cluster,
    '--services',
    service,
  ]).catch(() => ({ services: [] as ServiceInfo[] }));
  return out.services?.find((s) => s.status === 'ACTIVE');
}

async function requireService(ctx: ActionCtx, cluster: string, service: string): Promise<ServiceInfo> {
  const s = await describeService(ctx, cluster, service);
  if (!s) throw new ActionError(`Service ${service} not found in cluster ${cluster}.`);
  return s;
}

const svcInput = z.object({ cluster: ecsName, service: ecsName });

export const ecsActions: Action[] = [
  {
    id: 'ecs_list',
    service: 'ecs',
    level: 'view',
    mutating: false,
    listing: true,
    description: 'List ECS clusters and their services.',
    inputSchema: z.object({}),
    iamActions: ['ecs:ListClusters', 'ecs:DescribeClusters', 'ecs:ListServices', 'ecs:DescribeServices'],
    async read(_input, ctx) {
      const list = await awsRead<{ clusterArns?: string[] }>(ctx, ['ecs', 'list-clusters']);
      const arns = list.clusterArns ?? [];
      if (!arns.length) return [];
      const desc = await awsRead<{ clusters?: ClusterInfo[] }>(ctx, ['ecs', 'describe-clusters', '--clusters', ...arns]);
      const rows: Record<string, unknown>[] = [];
      for (const c of desc.clusters ?? []) {
        const svcs = await awsRead<{ serviceArns?: string[] }>(ctx, ['ecs', 'list-services', '--cluster', c.clusterName]);
        const svcArns = svcs.serviceArns ?? [];
        if (!svcArns.length) {
          rows.push({ cluster: c.clusterName, service: '', status: c.status, desired: '', running: c.runningTasksCount });
          continue;
        }
        for (let i = 0; i < svcArns.length; i += 10) {
          const d = await awsRead<{ services?: ServiceInfo[] }>(ctx, [
            'ecs',
            'describe-services',
            '--cluster',
            c.clusterName,
            '--services',
            ...svcArns.slice(i, i + 10),
          ]);
          for (const s of d.services ?? []) {
            rows.push({
              cluster: c.clusterName,
              service: s.serviceName,
              status: s.status,
              desired: s.desiredCount,
              running: s.runningCount,
              taskDefinition: s.taskDefinition.split('/').pop(),
            });
          }
        }
      }
      return rows;
    },
  },
  {
    id: 'ecs_create_cluster',
    service: 'ecs',
    level: 'create',
    mutating: true,
    description: 'Create an ECS (Fargate) cluster.',
    inputSchema: z.object({ name: ecsName }),
    iamActions: ['ecs:CreateCluster'],
    async prepare(input, ctx) {
      if (await describeCluster(ctx, input.name)) throw new ActionError(`Cluster ${input.name} already exists.`);
      return {
        actionId: 'ecs_create_cluster',
        input,
        title: `Create ECS cluster ${input.name}`,
        destructive: false,
        facts: [],
        steps: [
          write('create', `Create cluster ${input.name}`, [
            'ecs',
            'create-cluster',
            '--cluster-name',
            input.name,
            '--capacity-providers',
            'FARGATE',
          ]),
        ],
      };
    },
  },
  {
    id: 'ecs_scale_service',
    service: 'ecs',
    level: 'edit',
    mutating: true,
    description: 'Set the desired task count of an ECS service.',
    inputSchema: svcInput.extend({ desiredCount: z.number().int().min(0).max(20) }),
    iamActions: ['ecs:UpdateService'],
    async prepare(input, ctx) {
      const s = await requireService(ctx, input.cluster, input.service);
      return {
        actionId: 'ecs_scale_service',
        input,
        title: `Scale ${input.service} to ${input.desiredCount}`,
        destructive: input.desiredCount === 0,
        facts: [`Currently desired ${s.desiredCount}, running ${s.runningCount}`],
        steps: [
          write('scale', `Set desired count to ${input.desiredCount}`, [
            'ecs',
            'update-service',
            '--cluster',
            input.cluster,
            '--service',
            input.service,
            '--desired-count',
            String(input.desiredCount),
          ]),
        ],
      };
    },
  },
  {
    id: 'ecs_redeploy',
    service: 'ecs',
    level: 'edit',
    mutating: true,
    description: 'Force a new deployment of an ECS service (restarts its tasks).',
    inputSchema: svcInput,
    iamActions: ['ecs:UpdateService'],
    async prepare(input, ctx) {
      await requireService(ctx, input.cluster, input.service);
      return {
        actionId: 'ecs_redeploy',
        input,
        title: `Redeploy ${input.service}`,
        destructive: false,
        facts: [],
        steps: [
          write('redeploy', 'Force new deployment', [
            'ecs',
            'update-service',
            '--cluster',
            input.cluster,
            '--service',
            input.service,
            '--force-new-deployment',
          ]),
        ],
      };
    },
  },
  {
    id: 'ecs_delete_service',
    service: 'ecs',
    level: 'delete',
    mutating: true,
    description: 'Scale an ECS service to 0 and delete it.',
    inputSchema: svcInput,
    iamActions: ['ecs:UpdateService', 'ecs:DeleteService'],
    async prepare(input, ctx) {
      await requireService(ctx, input.cluster, input.service);
      return {
        actionId: 'ecs_delete_service',
        input,
        title: `Delete service ${input.service}`,
        destructive: true,
        facts: [],
        steps: [
          write('scale-zero', 'Scale to 0', [
            'ecs',
            'update-service',
            '--cluster',
            input.cluster,
            '--service',
            input.service,
            '--desired-count',
            '0',
          ]),
          write('delete', `Delete ${input.service}`, [
            'ecs',
            'delete-service',
            '--cluster',
            input.cluster,
            '--service',
            input.service,
            '--force',
          ]),
        ],
      };
    },
  },
  {
    id: 'ecs_delete_cluster',
    service: 'ecs',
    level: 'delete',
    mutating: true,
    description: 'Delete an ECS cluster that has no services.',
    inputSchema: z.object({ name: ecsName }),
    iamActions: ['ecs:DeleteCluster'],
    async prepare(input, ctx) {
      const c = await describeCluster(ctx, input.name);
      if (!c) throw new ActionError(`Cluster ${input.name} not found.`);
      if (c.activeServicesCount > 0) {
        throw new ActionError(`Cluster ${input.name} still has ${c.activeServicesCount} service(s); delete them first.`);
      }
      return {
        actionId: 'ecs_delete_cluster',
        input,
        title: `Delete cluster ${input.name}`,
        destructive: true,
        facts: ['Cluster has no services'],
        steps: [write('delete', `Delete ${input.name}`, ['ecs', 'delete-cluster', '--cluster', input.name])],
      };
    },
  },
];
