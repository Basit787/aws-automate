import { z } from 'zod';
import type { Level, ServiceId } from '../../../permissions/catalog.js';
import { azRead, azTry, azWrite } from '../../lib/helpers.js';
import { type Action, ActionError, type WriteAction } from '../../types.js';
import {
  type NameInGroup,
  azExists,
  groupExists,
  location,
  nameInGroup,
  requireGroup,
  resourceGroup,
  resourceName,
} from './shared.js';

type ExistingSpec = {
  id: string;
  service: ServiceId;
  level: Level;
  description: string;
  iamActions: string[];
  /** what the resource is called in plan titles, e.g. "VM" */
  noun: string;
  verb: string;
  destructive?: boolean;
  warning?: string;
  /** az args that succeed only when the resource exists */
  show: (i: NameInGroup) => string[];
  args: (i: NameInGroup) => string[];
};

/** A one-command change to a resource that must already exist (start, stop, restart, delete). */
const onExisting = (spec: ExistingSpec): WriteAction<NameInGroup> => ({
  id: spec.id,
  service: spec.service,
  level: spec.level,
  mutating: true,
  description: spec.description,
  inputSchema: nameInGroup,
  iamActions: spec.iamActions,
  async prepare(input, ctx) {
    if (!(await azExists(ctx, spec.show(input), `${spec.noun} ${input.name}`))) {
      throw new ActionError(`${spec.noun} ${input.name} was not found in resource group ${input.resourceGroup}.`);
    }
    return {
      actionId: spec.id,
      input,
      title: `${spec.verb} ${spec.noun} ${input.name}`,
      destructive: !!spec.destructive,
      ...(spec.warning ? { warning: spec.warning } : {}),
      facts: [`${spec.noun} ${input.name} exists in ${input.resourceGroup}`],
      steps: [azWrite('run', `${spec.verb} ${spec.noun} ${input.name}`, spec.args(input))],
    };
  },
});

const rg = (i: NameInGroup) => ['--name', i.name, '--resource-group', i.resourceGroup];

const existing: ExistingSpec[] = [
  {
    id: 'az_vm_start',
    service: 'az-vm',
    level: 'edit',
    description: 'Start an Azure virtual machine.',
    iamActions: ['Microsoft.Compute/virtualMachines/start/action'],
    noun: 'VM',
    verb: 'Start',
    show: (i) => ['vm', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['vm', 'start', ...rg(i)],
  },
  {
    id: 'az_vm_stop',
    service: 'az-vm',
    level: 'edit',
    description: 'Stop and deallocate an Azure virtual machine (compute billing stops; disks are kept).',
    iamActions: ['Microsoft.Compute/virtualMachines/deallocate/action'],
    noun: 'VM',
    verb: 'Stop',
    show: (i) => ['vm', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['vm', 'deallocate', ...rg(i)],
  },
  {
    id: 'az_vm_restart',
    service: 'az-vm',
    level: 'edit',
    description: 'Restart an Azure virtual machine.',
    iamActions: ['Microsoft.Compute/virtualMachines/restart/action'],
    noun: 'VM',
    verb: 'Restart',
    show: (i) => ['vm', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['vm', 'restart', ...rg(i)],
  },
  {
    id: 'az_vm_delete',
    service: 'az-vm',
    level: 'delete',
    description: 'Delete an Azure virtual machine. Its disks, NIC and public IP are left in the resource group.',
    iamActions: ['Microsoft.Compute/virtualMachines/delete'],
    noun: 'VM',
    verb: 'Delete',
    destructive: true,
    show: (i) => ['vm', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['vm', 'delete', ...rg(i), '--yes'],
  },
  {
    id: 'az_storage_account_delete',
    service: 'az-storage',
    level: 'delete',
    description: 'Delete an Azure storage account and all data in it.',
    iamActions: ['Microsoft.Storage/storageAccounts/delete'],
    noun: 'storage account',
    verb: 'Delete',
    destructive: true,
    warning: 'Every container, blob, file share, queue and table in the account is deleted.',
    show: (i) => ['storage', 'account', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['storage', 'account', 'delete', ...rg(i), '--yes'],
  },
  ...(['restart', 'start', 'stop'] as const).map(
    (verb): ExistingSpec => ({
      id: `az_webapp_${verb}`,
      service: 'az-webapp',
      level: 'edit',
      description: `${verb[0].toUpperCase()}${verb.slice(1)} an App Service web app.`,
      iamActions: [`Microsoft.Web/sites/${verb}/action`],
      noun: 'web app',
      verb: `${verb[0].toUpperCase()}${verb.slice(1)}`,
      show: (i) => ['webapp', 'show', ...rg(i), '--query', 'id'],
      args: (i) => ['webapp', verb, ...rg(i)],
    }),
  ),
  {
    id: 'az_webapp_delete',
    service: 'az-webapp',
    level: 'delete',
    description: 'Delete an App Service web app (its App Service plan is kept).',
    iamActions: ['Microsoft.Web/sites/delete'],
    noun: 'web app',
    verb: 'Delete',
    destructive: true,
    show: (i) => ['webapp', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['webapp', 'delete', ...rg(i), '--keep-empty-plan'],
  },
  {
    id: 'az_functionapp_restart',
    service: 'az-functionapp',
    level: 'edit',
    description: 'Restart an Azure Function app.',
    iamActions: ['Microsoft.Web/sites/restart/action'],
    noun: 'function app',
    verb: 'Restart',
    show: (i) => ['functionapp', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['functionapp', 'restart', ...rg(i)],
  },
  {
    id: 'az_functionapp_delete',
    service: 'az-functionapp',
    level: 'delete',
    description: 'Delete an Azure Function app.',
    iamActions: ['Microsoft.Web/sites/delete'],
    noun: 'function app',
    verb: 'Delete',
    destructive: true,
    show: (i) => ['functionapp', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['functionapp', 'delete', ...rg(i)],
  },
  {
    id: 'az_containerapp_delete',
    service: 'az-containerapp',
    level: 'delete',
    description: 'Delete an Azure Container App.',
    iamActions: ['Microsoft.App/containerApps/delete'],
    noun: 'container app',
    verb: 'Delete',
    destructive: true,
    show: (i) => ['containerapp', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['containerapp', 'delete', ...rg(i), '--yes'],
  },
  {
    id: 'az_aks_start',
    service: 'az-aks',
    level: 'edit',
    description: 'Start a stopped AKS cluster.',
    iamActions: ['Microsoft.ContainerService/managedClusters/start/action'],
    noun: 'AKS cluster',
    verb: 'Start',
    show: (i) => ['aks', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['aks', 'start', ...rg(i)],
  },
  {
    id: 'az_aks_stop',
    service: 'az-aks',
    level: 'edit',
    description: 'Stop an AKS cluster (node VMs are deallocated).',
    iamActions: ['Microsoft.ContainerService/managedClusters/stop/action'],
    noun: 'AKS cluster',
    verb: 'Stop',
    show: (i) => ['aks', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['aks', 'stop', ...rg(i)],
  },
  {
    id: 'az_aks_delete',
    service: 'az-aks',
    level: 'delete',
    description: 'Delete an AKS cluster. Runs in the background on Azure; it takes several minutes.',
    iamActions: ['Microsoft.ContainerService/managedClusters/delete'],
    noun: 'AKS cluster',
    verb: 'Delete',
    destructive: true,
    show: (i) => ['aks', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['aks', 'delete', ...rg(i), '--yes', '--no-wait'],
  },
  {
    id: 'az_acr_delete',
    service: 'az-acr',
    level: 'delete',
    description: 'Delete an Azure Container Registry and every image in it.',
    iamActions: ['Microsoft.ContainerRegistry/registries/delete'],
    noun: 'registry',
    verb: 'Delete',
    destructive: true,
    show: (i) => ['acr', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['acr', 'delete', ...rg(i), '--yes'],
  },
  {
    id: 'az_sql_server_delete',
    service: 'az-sql',
    level: 'delete',
    description: 'Delete an Azure SQL logical server and all of its databases.',
    iamActions: ['Microsoft.Sql/servers/delete'],
    noun: 'SQL server',
    verb: 'Delete',
    destructive: true,
    warning: 'All databases on the server are deleted.',
    show: (i) => ['sql', 'server', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['sql', 'server', 'delete', ...rg(i), '--yes'],
  },
  {
    id: 'az_cosmosdb_delete',
    service: 'az-cosmosdb',
    level: 'delete',
    description: 'Delete a Cosmos DB account and all of its databases.',
    iamActions: ['Microsoft.DocumentDB/databaseAccounts/delete'],
    noun: 'Cosmos DB account',
    verb: 'Delete',
    destructive: true,
    show: (i) => ['cosmosdb', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['cosmosdb', 'delete', ...rg(i), '--yes'],
  },
  {
    id: 'az_keyvault_delete',
    service: 'az-keyvault',
    level: 'delete',
    description: 'Delete a Key Vault (soft delete: it can be recovered during the retention period).',
    iamActions: ['Microsoft.KeyVault/vaults/delete'],
    noun: 'Key Vault',
    verb: 'Delete',
    destructive: true,
    show: (i) => ['keyvault', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['keyvault', 'delete', ...rg(i)],
  },
  {
    id: 'az_vnet_delete',
    service: 'az-network',
    level: 'delete',
    description: 'Delete a virtual network (fails while resources still use it).',
    iamActions: ['Microsoft.Network/virtualNetworks/delete'],
    noun: 'virtual network',
    verb: 'Delete',
    destructive: true,
    show: (i) => ['network', 'vnet', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['network', 'vnet', 'delete', ...rg(i)],
  },
  {
    id: 'az_dns_zone_delete',
    service: 'az-dns',
    level: 'delete',
    description: 'Delete a DNS zone and all of its records.',
    iamActions: ['Microsoft.Network/dnszones/delete'],
    noun: 'DNS zone',
    verb: 'Delete',
    destructive: true,
    show: (i) => ['network', 'dns', 'zone', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['network', 'dns', 'zone', 'delete', ...rg(i), '--yes'],
  },
  {
    id: 'az_servicebus_namespace_delete',
    service: 'az-servicebus',
    level: 'delete',
    description: 'Delete a Service Bus namespace with all its queues and topics.',
    iamActions: ['Microsoft.ServiceBus/namespaces/delete'],
    noun: 'Service Bus namespace',
    verb: 'Delete',
    destructive: true,
    show: (i) => ['servicebus', 'namespace', 'show', ...rg(i), '--query', 'id'],
    args: (i) => ['servicebus', 'namespace', 'delete', ...rg(i)],
  },
];

const dnsName = z
  .string()
  .regex(/^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/, 'a domain such as example.com');

const creates: Action[] = [
  {
    id: 'az_group_create',
    service: 'az-resourcegroups',
    level: 'create',
    mutating: true,
    description: 'Create an Azure resource group.',
    inputSchema: z.object({ name: resourceGroup, location }),
    iamActions: ['Microsoft.Resources/subscriptions/resourceGroups/write'],
    async prepare(input, ctx) {
      const loc = input.location ?? ctx.region;
      if (await groupExists(ctx, input.name)) throw new ActionError(`Resource group ${input.name} already exists.`);
      return {
        actionId: 'az_group_create',
        input,
        title: `Create resource group ${input.name}`,
        destructive: false,
        facts: [`Resource group ${input.name} does not exist yet`, `Location ${loc}`],
        steps: [azWrite('create', `Create resource group ${input.name} in ${loc}`, ['group', 'create', '--name', input.name, '--location', loc])],
      };
    },
  },
  {
    id: 'az_group_delete',
    service: 'az-resourcegroups',
    level: 'delete',
    mutating: true,
    description: 'Delete an Azure resource group and EVERY resource in it. Runs in the background on Azure.',
    inputSchema: z.object({ name: resourceGroup }),
    iamActions: ['Microsoft.Resources/subscriptions/resourceGroups/delete'],
    async prepare(input, ctx) {
      if (!(await groupExists(ctx, input.name))) throw new ActionError(`Resource group ${input.name} does not exist.`);
      const resources = await azRead<{ name: string; type: string }[]>(ctx, ['resource', 'list', '--resource-group', input.name]);
      const names = (Array.isArray(resources) ? resources : []).map((r) => `${r.name} (${r.type})`).sort();
      return {
        actionId: 'az_group_delete',
        input,
        title: `Delete resource group ${input.name}`,
        destructive: true,
        warning: `Deletes ${names.length} resource(s) in the group. This cannot be undone.`,
        facts: names.length ? names.slice(0, 20) : ['The resource group is empty'],
        steps: [azWrite('delete', `Delete resource group ${input.name}`, ['group', 'delete', '--name', input.name, '--yes', '--no-wait'])],
      };
    },
  },
  {
    id: 'az_storage_account_create',
    service: 'az-storage',
    level: 'create',
    mutating: true,
    description: 'Create a private StorageV2 account (TLS 1.2, no public blob access, HTTPS only).',
    inputSchema: z.object({
      name: z.string().regex(/^[a-z0-9]{3,24}$/, 'storage account names are 3-24 lowercase letters and digits'),
      resourceGroup,
      location,
      sku: z.enum(['Standard_LRS', 'Standard_ZRS', 'Standard_GRS']).default('Standard_LRS'),
    }),
    iamActions: ['Microsoft.Storage/storageAccounts/write'],
    async prepare(input, ctx) {
      const loc = input.location ?? ctx.region;
      const facts = [await requireGroup(ctx, input.resourceGroup)];
      const check = await azRead<{ nameAvailable?: boolean; message?: string }>(ctx, ['storage', 'account', 'check-name', '--name', input.name]);
      if (!check.nameAvailable) throw new ActionError(`Storage account name ${input.name} is not available: ${check.message ?? 'taken'}`);
      facts.push(`Name ${input.name} is available`, `SKU ${input.sku}, location ${loc}`);
      return {
        actionId: 'az_storage_account_create',
        input,
        title: `Create storage account ${input.name}`,
        destructive: false,
        facts,
        steps: [
          azWrite('create', `Create storage account ${input.name}`, [
            'storage', 'account', 'create',
            '--name', input.name,
            '--resource-group', input.resourceGroup,
            '--location', loc,
            '--sku', input.sku,
            '--kind', 'StorageV2',
            '--min-tls-version', 'TLS1_2',
            '--allow-blob-public-access', 'false',
            '--https-only', 'true',
          ]),
        ],
      };
    },
  },
  {
    id: 'az_storage_container_create',
    service: 'az-storage',
    level: 'create',
    mutating: true,
    description: 'Create a private blob container in a storage account.',
    inputSchema: z.object({
      account: z.string().regex(/^[a-z0-9]{3,24}$/),
      resourceGroup,
      name: z.string().regex(/^[a-z0-9](?!.*--)[a-z0-9-]{1,61}[a-z0-9]$/, 'container names are 3-63 lowercase letters, digits and -'),
    }),
    iamActions: ['Microsoft.Storage/storageAccounts/blobServices/containers/write'],
    async prepare(input, ctx) {
      const base = ['--storage-account', input.account, '--resource-group', input.resourceGroup, '--name', input.name];
      if (await azExists(ctx, ['storage', 'container-rm', 'show', ...base], `container ${input.name}`)) {
        throw new ActionError(`Container ${input.name} already exists in ${input.account}.`);
      }
      return {
        actionId: 'az_storage_container_create',
        input,
        title: `Create container ${input.name} in ${input.account}`,
        destructive: false,
        facts: [`Container ${input.name} does not exist yet`, 'Public access: off'],
        steps: [azWrite('create', `Create container ${input.name}`, ['storage', 'container-rm', 'create', ...base, '--public-access', 'off'])],
      };
    },
  },
  {
    id: 'az_vm_create',
    service: 'az-vm',
    level: 'create',
    mutating: true,
    description:
      'Create a Linux VM with a public IP and SSH open. Pass sshPublicKey (contents of ~/.ssh/id_*.pub) so the user can log in.',
    inputSchema: z.object({
      name: resourceName,
      resourceGroup,
      location,
      image: z.enum(['Ubuntu2204', 'Ubuntu2404', 'Debian11', 'Debian12']).default('Ubuntu2204'),
      size: z.string().regex(/^Standard_[A-Za-z0-9_]+$/).default('Standard_B1s'),
      adminUsername: z.string().regex(/^[a-z_][a-z0-9_-]{0,31}$/).default('azureuser'),
      sshPublicKey: z
        .string()
        .regex(/^(ssh-(rsa|ed25519)|ecdsa-sha2-nistp\d+) [A-Za-z0-9+/=]+( .*)?$/, 'an OpenSSH public key')
        .optional(),
    }),
    iamActions: [
      'Microsoft.Compute/virtualMachines/write',
      'Microsoft.Network/networkInterfaces/write',
      'Microsoft.Network/publicIPAddresses/write',
      'Microsoft.Network/virtualNetworks/write',
      'Microsoft.Network/networkSecurityGroups/write',
    ],
    async prepare(input, ctx) {
      const loc = input.location ?? ctx.region;
      const facts = [await requireGroup(ctx, input.resourceGroup)];
      if (await azExists(ctx, ['vm', 'show', '--name', input.name, '--resource-group', input.resourceGroup, '--query', 'id'], `VM ${input.name}`)) {
        throw new ActionError(`VM ${input.name} already exists in ${input.resourceGroup}.`);
      }
      facts.push(`${input.image} on ${input.size} in ${loc}`, `Admin user ${input.adminUsername}`);
      return {
        actionId: 'az_vm_create',
        input,
        title: `Create VM ${input.name}`,
        destructive: false,
        ...(input.sshPublicKey
          ? {}
          : { warning: 'No SSH public key given: Azure generates one on the server and you will not have the private key.' }),
        facts,
        steps: [
          azWrite(
            'create',
            `Create VM ${input.name}`,
            [
              'vm', 'create',
              '--name', input.name,
              '--resource-group', input.resourceGroup,
              '--location', loc,
              '--image', input.image,
              '--size', input.size,
              '--admin-username', input.adminUsername,
              '--public-ip-sku', 'Standard',
              '--nsg-rule', 'SSH',
              ...(input.sshPublicKey ? ['--ssh-key-values', input.sshPublicKey] : ['--generate-ssh-keys']),
            ],
            { capture: { ip: 'publicIpAddress' } },
          ),
        ],
        summaryTemplate: `VM ${input.name} is running: ssh ${input.adminUsername}@{{create.ip}}`,
      };
    },
  },
  {
    id: 'az_webapp_create',
    service: 'az-webapp',
    level: 'create',
    mutating: true,
    description:
      'Create a Linux App Service web app (and its App Service plan if missing). runtime e.g. "NODE:20-lts", "PYTHON:3.12", "DOTNETCORE:8.0".',
    inputSchema: z.object({
      name: resourceName,
      resourceGroup,
      runtime: z.string().regex(/^[A-Z]+:[\w.-]+$/, 'e.g. NODE:20-lts').default('NODE:20-lts'),
      plan: resourceName.optional().describe('defaults to <name>-plan'),
      sku: z.enum(['F1', 'B1', 'B2', 'S1', 'P1v3']).default('B1'),
    }),
    iamActions: ['Microsoft.Web/sites/write', 'Microsoft.Web/serverfarms/write'],
    async prepare(input, ctx) {
      const plan = input.plan ?? `${input.name}-plan`;
      const facts = [await requireGroup(ctx, input.resourceGroup)];
      if (await azExists(ctx, ['webapp', 'show', '--name', input.name, '--resource-group', input.resourceGroup, '--query', 'id'], `web app ${input.name}`)) {
        throw new ActionError(`Web app ${input.name} already exists.`);
      }
      const planExists = await azExists(
        ctx,
        ['appservice', 'plan', 'show', '--name', plan, '--resource-group', input.resourceGroup, '--query', 'id'],
        `plan ${plan}`,
      );
      facts.push(planExists ? `App Service plan ${plan} exists` : `App Service plan ${plan} (${input.sku}, Linux) will be created`);
      return {
        actionId: 'az_webapp_create',
        input,
        title: `Create web app ${input.name}`,
        destructive: false,
        facts,
        steps: [
          ...(planExists
            ? []
            : [
                azWrite('plan', `Create App Service plan ${plan}`, [
                  'appservice', 'plan', 'create', '--name', plan, '--resource-group', input.resourceGroup, '--sku', input.sku, '--is-linux',
                ]),
              ]),
          azWrite('create', `Create web app ${input.name} (${input.runtime})`, [
            'webapp', 'create', '--name', input.name, '--resource-group', input.resourceGroup, '--plan', plan, '--runtime', input.runtime,
          ]),
        ],
        summaryTemplate: `Web app ready: https://${input.name}.azurewebsites.net`,
      };
    },
  },
  {
    id: 'az_acr_create',
    service: 'az-acr',
    level: 'create',
    mutating: true,
    description: 'Create an Azure Container Registry.',
    inputSchema: z.object({
      name: z.string().regex(/^[a-zA-Z0-9]{5,50}$/, 'registry names are 5-50 letters and digits'),
      resourceGroup,
      sku: z.enum(['Basic', 'Standard', 'Premium']).default('Basic'),
    }),
    iamActions: ['Microsoft.ContainerRegistry/registries/write'],
    async prepare(input, ctx) {
      const facts = [await requireGroup(ctx, input.resourceGroup)];
      const check = await azRead<{ nameAvailable?: boolean; message?: string }>(ctx, ['acr', 'check-name', '--name', input.name]);
      if (!check.nameAvailable) throw new ActionError(`Registry name ${input.name} is not available: ${check.message ?? 'taken'}`);
      facts.push(`Name ${input.name} is available`);
      return {
        actionId: 'az_acr_create',
        input,
        title: `Create registry ${input.name}`,
        destructive: false,
        facts,
        steps: [azWrite('create', `Create registry ${input.name} (${input.sku})`, ['acr', 'create', '--name', input.name, '--resource-group', input.resourceGroup, '--sku', input.sku])],
      };
    },
  },
  {
    id: 'az_keyvault_create',
    service: 'az-keyvault',
    level: 'create',
    mutating: true,
    description: 'Create a Key Vault that uses Azure RBAC for data access.',
    inputSchema: z.object({
      name: z.string().regex(/^[A-Za-z][A-Za-z0-9-]{1,22}[A-Za-z0-9]$/, 'vault names are 3-24 letters, digits and -'),
      resourceGroup,
      location,
    }),
    iamActions: ['Microsoft.KeyVault/vaults/write'],
    async prepare(input, ctx) {
      const loc = input.location ?? ctx.region;
      const facts = [await requireGroup(ctx, input.resourceGroup)];
      const taken = await azTry(ctx, ['keyvault', 'show', '--name', input.name, '--query', 'id']);
      if (taken.exitCode === 0) throw new ActionError(`Key Vault ${input.name} already exists.`);
      facts.push(`Location ${loc}`, 'Access: Azure RBAC');
      return {
        actionId: 'az_keyvault_create',
        input,
        title: `Create Key Vault ${input.name}`,
        destructive: false,
        facts,
        steps: [
          azWrite('create', `Create Key Vault ${input.name}`, [
            'keyvault', 'create', '--name', input.name, '--resource-group', input.resourceGroup, '--location', loc, '--enable-rbac-authorization', 'true',
          ]),
        ],
      };
    },
  },
  {
    id: 'az_vnet_create',
    service: 'az-network',
    level: 'create',
    mutating: true,
    description: 'Create a virtual network with one subnet.',
    inputSchema: z.object({
      name: resourceName,
      resourceGroup,
      location,
      addressPrefix: z.string().regex(/^\d{1,3}(\.\d{1,3}){3}\/\d{1,2}$/).default('10.0.0.0/16'),
      subnetName: resourceName.default('default'),
      subnetPrefix: z.string().regex(/^\d{1,3}(\.\d{1,3}){3}\/\d{1,2}$/).default('10.0.0.0/24'),
    }),
    iamActions: ['Microsoft.Network/virtualNetworks/write'],
    async prepare(input, ctx) {
      const loc = input.location ?? ctx.region;
      const facts = [await requireGroup(ctx, input.resourceGroup)];
      if (await azExists(ctx, ['network', 'vnet', 'show', '--name', input.name, '--resource-group', input.resourceGroup, '--query', 'id'], `vnet ${input.name}`)) {
        throw new ActionError(`Virtual network ${input.name} already exists.`);
      }
      facts.push(`${input.addressPrefix}, subnet ${input.subnetName} ${input.subnetPrefix}`);
      return {
        actionId: 'az_vnet_create',
        input,
        title: `Create virtual network ${input.name}`,
        destructive: false,
        facts,
        steps: [
          azWrite('create', `Create virtual network ${input.name}`, [
            'network', 'vnet', 'create',
            '--name', input.name,
            '--resource-group', input.resourceGroup,
            '--location', loc,
            '--address-prefixes', input.addressPrefix,
            '--subnet-name', input.subnetName,
            '--subnet-prefixes', input.subnetPrefix,
          ]),
        ],
      };
    },
  },
  {
    id: 'az_dns_zone_create',
    service: 'az-dns',
    level: 'create',
    mutating: true,
    description: 'Create a public DNS zone and return its name servers.',
    inputSchema: z.object({ name: dnsName, resourceGroup }),
    iamActions: ['Microsoft.Network/dnszones/write'],
    async prepare(input, ctx) {
      const facts = [await requireGroup(ctx, input.resourceGroup)];
      if (await azExists(ctx, ['network', 'dns', 'zone', 'show', '--name', input.name, '--resource-group', input.resourceGroup, '--query', 'id'], `zone ${input.name}`)) {
        throw new ActionError(`DNS zone ${input.name} already exists.`);
      }
      return {
        actionId: 'az_dns_zone_create',
        input,
        title: `Create DNS zone ${input.name}`,
        destructive: false,
        facts,
        steps: [azWrite('create', `Create DNS zone ${input.name}`, ['network', 'dns', 'zone', 'create', '--name', input.name, '--resource-group', input.resourceGroup])],
      };
    },
  },
  {
    id: 'az_servicebus_namespace_create',
    service: 'az-servicebus',
    level: 'create',
    mutating: true,
    description: 'Create a Service Bus namespace (Standard is needed for topics).',
    inputSchema: z.object({
      name: z.string().regex(/^[A-Za-z][A-Za-z0-9-]{4,48}[A-Za-z0-9]$/, 'namespace names are 6-50 letters, digits and -'),
      resourceGroup,
      location,
      sku: z.enum(['Basic', 'Standard', 'Premium']).default('Basic'),
    }),
    iamActions: ['Microsoft.ServiceBus/namespaces/write'],
    async prepare(input, ctx) {
      const loc = input.location ?? ctx.region;
      const facts = [await requireGroup(ctx, input.resourceGroup)];
      const check = await azRead<{ nameAvailable?: boolean; message?: string }>(ctx, ['servicebus', 'namespace', 'exists', '--name', input.name]);
      if (check.nameAvailable === false) throw new ActionError(`Namespace ${input.name} is not available: ${check.message ?? 'taken'}`);
      facts.push(`SKU ${input.sku}, location ${loc}`);
      return {
        actionId: 'az_servicebus_namespace_create',
        input,
        title: `Create Service Bus namespace ${input.name}`,
        destructive: false,
        facts,
        steps: [
          azWrite('create', `Create namespace ${input.name}`, [
            'servicebus', 'namespace', 'create', '--name', input.name, '--resource-group', input.resourceGroup, '--location', loc, '--sku', input.sku,
          ]),
        ],
      };
    },
  },
  {
    id: 'az_servicebus_queue_create',
    service: 'az-servicebus',
    level: 'create',
    mutating: true,
    description: 'Create a queue in a Service Bus namespace.',
    inputSchema: z.object({
      namespace: z.string().regex(/^[A-Za-z][A-Za-z0-9-]{4,48}[A-Za-z0-9]$/),
      resourceGroup,
      name: z.string().regex(/^[A-Za-z0-9][\w.-]{0,259}$/, 'queue names use letters, digits, _ . -'),
    }),
    iamActions: ['Microsoft.ServiceBus/namespaces/queues/write'],
    async prepare(input, ctx) {
      const base = ['--namespace-name', input.namespace, '--resource-group', input.resourceGroup, '--name', input.name];
      if (await azExists(ctx, ['servicebus', 'queue', 'show', ...base, '--query', 'id'], `queue ${input.name}`)) {
        throw new ActionError(`Queue ${input.name} already exists.`);
      }
      return {
        actionId: 'az_servicebus_queue_create',
        input,
        title: `Create queue ${input.name}`,
        destructive: false,
        facts: [`Namespace ${input.namespace}`],
        steps: [azWrite('create', `Create queue ${input.name}`, ['servicebus', 'queue', 'create', ...base])],
      };
    },
  },
];

export const azureResourceActions: Action[] = [...creates, ...existing.map(onExisting)];
