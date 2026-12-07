import { z } from 'zod';
import { azRead, azWrite, shortHash } from '../../lib/helpers.js';
import { ActionError, type ActionCtx, type Step, type WriteAction } from '../../types.js';
import { serviceNameFrom } from '../deploy-github.js';
import { azExists, groupExists, location, resourceGroup } from './shared.js';

const appName = z.string().regex(/^[a-z][a-z0-9-]{0,30}[a-z0-9]$/, 'container app names are 2-32 lowercase letters, digits and -');
const DEFAULT_ENV = 'aa-env';

type Lookup = { facts: string[]; steps: Step[]; appExists: boolean };

/** Shared lookups: resource group, Container Apps environment and the app itself. */
async function lookup(ctx: ActionCtx, group: string, env: string, app: string, loc: string): Promise<Lookup> {
  const facts: string[] = [];
  const steps: Step[] = [];
  if (await groupExists(ctx, group)) {
    facts.push(`Resource group ${group} exists`);
  } else {
    facts.push(`Resource group ${group} will be created in ${loc}`);
    steps.push(azWrite('group', `Create resource group ${group}`, ['group', 'create', '--name', group, '--location', loc]));
  }
  const envExists =
    steps.length === 0 &&
    (await azExists(ctx, ['containerapp', 'env', 'show', '--name', env, '--resource-group', group, '--query', 'id'], `environment ${env}`));
  if (envExists) {
    facts.push(`Container Apps environment ${env} exists`);
  } else {
    facts.push(`Container Apps environment ${env} will be created`);
    steps.push(
      azWrite('env', `Create Container Apps environment ${env}`, [
        'containerapp', 'env', 'create', '--name', env, '--resource-group', group, '--location', loc, '--logs-destination', 'none',
      ]),
    );
  }
  const appExists =
    envExists &&
    (await azExists(ctx, ['containerapp', 'show', '--name', app, '--resource-group', group, '--query', 'id'], `container app ${app}`));
  facts.push(appExists ? `Container app ${app} exists and will be updated` : `Container app ${app} will be created`);
  return { facts, steps, appExists };
}

const fqdnArgs = ['--query', 'properties.configuration.ingress.fqdn', '--output', 'tsv'];

export const containerAppDeployImage: WriteAction<{
  name: string;
  image: string;
  targetPort: number;
  resourceGroup: string;
  environment: string;
  location?: string;
}> = {
  id: 'az_containerapp_deploy_image',
  service: 'az-containerapp',
  level: 'create',
  mutating: true,
  description:
    'Run a public container image (e.g. nginx:latest) on Azure Container Apps with a public HTTPS URL. Creates the resource group and environment when missing; re-running updates the image.',
  inputSchema: z.object({
    name: appName,
    image: z.string().regex(/^[\w.-]+(:\d+)?(\/[\w.-]+)*(:[\w.-]+)?(@sha256:[a-f0-9]{64})?$/, 'an image reference such as nginx:latest'),
    targetPort: z.number().int().min(1).max(65535),
    resourceGroup: resourceGroup.default('aa-apps'),
    environment: z.string().regex(/^[a-z][a-z0-9-]{1,30}[a-z0-9]$/).default(DEFAULT_ENV),
    location,
  }),
  iamActions: [
    'Microsoft.Resources/subscriptions/resourceGroups/write',
    'Microsoft.App/managedEnvironments/write',
    'Microsoft.App/containerApps/write',
  ],
  async prepare(input, ctx) {
    const loc = input.location ?? ctx.region;
    const { facts, steps, appExists } = await lookup(ctx, input.resourceGroup, input.environment, input.name, loc);
    const app = ['--name', input.name, '--resource-group', input.resourceGroup];
    steps.push(
      appExists
        ? azWrite('app', `Update ${input.name} to ${input.image}`, ['containerapp', 'update', ...app, '--image', input.image, ...fqdnArgs], {
            capture: { fqdn: '$raw' },
          })
        : azWrite(
            'app',
            `Create container app ${input.name} from ${input.image}`,
            [
              'containerapp', 'create', ...app,
              '--environment', input.environment,
              '--image', input.image,
              '--target-port', String(input.targetPort),
              '--ingress', 'external',
              ...fqdnArgs,
            ],
            { capture: { fqdn: '$raw' } },
          ),
    );
    return {
      actionId: 'az_containerapp_deploy_image',
      input,
      title: `${appExists ? 'Update' : 'Deploy'} container app ${input.name}`,
      destructive: false,
      facts,
      steps,
      summaryTemplate: 'Deployed: https://{{app.fqdn}}',
    };
  },
};

export const containerAppDeployGithub: WriteAction<{
  repoUrl: string;
  branch?: string;
  targetPort: number;
  name?: string;
  resourceGroup: string;
  location?: string;
}> = {
  id: 'az_containerapp_deploy_github',
  service: 'az-containerapp',
  level: 'create',
  mutating: true,
  description:
    'Deploy a public GitHub repo with a Dockerfile at its root to Azure Container Apps: ACR builds the image in the cloud (no local Docker), then a container app with a public HTTPS URL runs it. Re-running deploys the latest commit.',
  inputSchema: z.object({
    repoUrl: z
      .string()
      .regex(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+?(\.git)?\/?$/, 'must be a public https://github.com/owner/repo URL'),
    branch: z.string().regex(/^[\w./-]+$/).optional(),
    targetPort: z.number().int().min(1).max(65535),
    name: appName.optional(),
    resourceGroup: resourceGroup.default('aa-apps'),
    location,
  }),
  iamActions: [
    'Microsoft.Resources/subscriptions/resourceGroups/write',
    'Microsoft.ContainerRegistry/registries/write',
    'Microsoft.ContainerRegistry/registries/scheduleRun/action',
    'Microsoft.ContainerRegistry/registries/listCredentials/action',
    'Microsoft.App/managedEnvironments/write',
    'Microsoft.App/containerApps/write',
  ],
  async prepare(input, ctx) {
    const loc = input.location ?? ctx.region;
    const repoUrl = input.repoUrl.replace(/\/$/, '');
    const name = input.name ?? serviceNameFrom(repoUrl).slice(0, 32).replace(/-+$/, '');
    if (!appName.safeParse(name).success) throw new ActionError(`Pick a name: "${name}" is not a valid container app name.`);

    const ls = await ctx.run({ bin: 'git', args: ['ls-remote', repoUrl, input.branch ?? 'HEAD'], timeoutMs: 30_000 });
    if (ls.exitCode !== 0 || !ls.stdout.trim()) {
      throw new ActionError(`Repo ${repoUrl}${input.branch ? ` (branch ${input.branch})` : ''} is not reachable or is private.`);
    }
    const commit = ls.stdout.trim().split(/\s/)[0].slice(0, 12);

    const { facts, steps, appExists } = await lookup(ctx, input.resourceGroup, DEFAULT_ENV, name, loc);
    facts.unshift(`Repo reachable at commit ${commit}`);

    // registry names are global: derive a stable one from the subscription and group
    const registry = `aa${shortHash(ctx.subscriptionId ?? '', input.resourceGroup)}`;
    const groupReady = !steps.some((s) => s.id === 'group');
    const registryExists =
      groupReady &&
      (await azExists(ctx, ['acr', 'show', '--name', registry, '--resource-group', input.resourceGroup, '--query', 'id'], `registry ${registry}`));
    if (registryExists) {
      const acr = await azRead<{ adminUserEnabled?: boolean }>(ctx, ['acr', 'show', '--name', registry]);
      facts.push(`Registry ${registry} exists`);
      if (!acr.adminUserEnabled) {
        steps.push(azWrite('acr-admin', `Enable admin user on ${registry} so the app can pull`, ['acr', 'update', '--name', registry, '--admin-enabled', 'true']));
      }
    } else {
      facts.push(`Registry ${registry} will be created (Basic)`);
      steps.push(
        azWrite('acr', `Create registry ${registry}`, [
          'acr', 'create', '--name', registry, '--resource-group', input.resourceGroup, '--location', loc, '--sku', 'Basic', '--admin-enabled', 'true',
        ]),
      );
    }

    const image = `${registry}.azurecr.io/${name}:${commit}`;
    const context = `${repoUrl}.git${input.branch ? `#${input.branch}` : ''}`;
    steps.push(
      azWrite('build', `Build ${name}:${commit} in ACR from GitHub`, ['acr', 'build', '--registry', registry, '--image', `${name}:${commit}`, context], {
        cmd: { bin: 'az', args: ['acr', 'build', '--registry', registry, '--image', `${name}:${commit}`, context], raw: true, timeoutMs: 1_800_000 },
      }),
    );

    const app = ['--name', name, '--resource-group', input.resourceGroup];
    steps.push(
      appExists
        ? azWrite('app', `Update ${name} to ${commit}`, ['containerapp', 'update', ...app, '--image', image, ...fqdnArgs], {
            capture: { fqdn: '$raw' },
          })
        : azWrite(
            'app',
            `Create container app ${name}`,
            [
              'containerapp', 'create', ...app,
              '--environment', DEFAULT_ENV,
              '--image', image,
              '--registry-server', `${registry}.azurecr.io`,
              '--target-port', String(input.targetPort),
              '--ingress', 'external',
              ...fqdnArgs,
            ],
            { capture: { fqdn: '$raw' } },
          ),
    );

    return {
      actionId: 'az_containerapp_deploy_github',
      input,
      title: `Deploy ${repoUrl} to Azure Container Apps`,
      destructive: false,
      facts,
      steps,
      summaryTemplate: 'Deployed: https://{{app.fqdn}}',
    };
  },
};
