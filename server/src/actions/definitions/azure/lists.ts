import { z } from 'zod';
import type { ServiceId } from '../../../permissions/catalog.js';
import { azRead } from '../../lib/helpers.js';
import type { ViewAction } from '../../types.js';

type ListSpec = {
  service: ServiceId;
  id: string;
  description: string;
  args: string[];
  iamActions: string[];
  row: (item: any) => Record<string, unknown>;
};

const lastSegment = (value: string) => value.split('/').filter(Boolean).pop() ?? value;

const specs: ListSpec[] = [
  {
    service: 'az-resourcegroups',
    id: 'az_group_list',
    description: 'List Azure resource groups in the subscription.',
    args: ['group', 'list'],
    iamActions: ['Microsoft.Resources/subscriptions/resourceGroups/read'],
    row: (g) => ({ name: g.name, location: g.location, state: g.properties?.provisioningState ?? '' }),
  },
  {
    service: 'az-storage',
    id: 'az_storage_account_list',
    description: 'List Azure storage accounts.',
    args: ['storage', 'account', 'list'],
    iamActions: ['Microsoft.Storage/storageAccounts/read'],
    row: (a) => ({
      name: a.name,
      resourceGroup: a.resourceGroup,
      location: a.location,
      kind: a.kind,
      sku: a.sku?.name ?? '',
    }),
  },
  {
    service: 'az-vm',
    id: 'az_vm_list',
    description: 'List Azure virtual machines with power state and public IP.',
    args: ['vm', 'list', '--show-details'],
    iamActions: ['Microsoft.Compute/virtualMachines/read'],
    row: (v) => ({
      name: v.name,
      resourceGroup: v.resourceGroup,
      location: v.location,
      size: v.hardwareProfile?.vmSize ?? '',
      power: v.powerState ?? '',
      publicIp: v.publicIps ?? '',
    }),
  },
  {
    service: 'az-webapp',
    id: 'az_webapp_list',
    description: 'List Azure App Service web apps.',
    args: ['webapp', 'list'],
    iamActions: ['Microsoft.Web/sites/read'],
    row: (w) => ({ name: w.name, resourceGroup: w.resourceGroup, state: w.state, url: w.defaultHostName ?? '' }),
  },
  {
    service: 'az-functionapp',
    id: 'az_functionapp_list',
    description: 'List Azure Function apps.',
    args: ['functionapp', 'list'],
    iamActions: ['Microsoft.Web/sites/read'],
    row: (f) => ({ name: f.name, resourceGroup: f.resourceGroup, state: f.state, url: f.defaultHostName ?? '' }),
  },
  {
    service: 'az-containerapp',
    id: 'az_containerapp_list',
    description: 'List Azure Container Apps with their public URL.',
    args: ['containerapp', 'list'],
    iamActions: ['Microsoft.App/containerApps/read'],
    row: (c) => ({
      name: c.name,
      resourceGroup: c.resourceGroup,
      status: c.properties?.runningStatus ?? c.properties?.provisioningState ?? '',
      fqdn: c.properties?.configuration?.ingress?.fqdn ?? '',
    }),
  },
  {
    service: 'az-aks',
    id: 'az_aks_list',
    description: 'List AKS Kubernetes clusters.',
    args: ['aks', 'list'],
    iamActions: ['Microsoft.ContainerService/managedClusters/read'],
    row: (k) => ({
      name: k.name,
      resourceGroup: k.resourceGroup,
      version: k.kubernetesVersion,
      power: k.powerState?.code ?? '',
      nodes: (k.agentPoolProfiles ?? []).reduce((n: number, p: { count?: number }) => n + (p.count ?? 0), 0),
    }),
  },
  {
    service: 'az-acr',
    id: 'az_acr_list',
    description: 'List Azure Container Registries.',
    args: ['acr', 'list'],
    iamActions: ['Microsoft.ContainerRegistry/registries/read'],
    row: (r) => ({ name: r.name, resourceGroup: r.resourceGroup, loginServer: r.loginServer, sku: r.sku?.name ?? '' }),
  },
  {
    service: 'az-sql',
    id: 'az_sql_server_list',
    description: 'List Azure SQL logical servers.',
    args: ['sql', 'server', 'list'],
    iamActions: ['Microsoft.Sql/servers/read'],
    row: (s) => ({ name: s.name, resourceGroup: s.resourceGroup, fqdn: s.fullyQualifiedDomainName, version: s.version }),
  },
  {
    service: 'az-cosmosdb',
    id: 'az_cosmosdb_list',
    description: 'List Cosmos DB accounts.',
    args: ['cosmosdb', 'list'],
    iamActions: ['Microsoft.DocumentDB/databaseAccounts/read'],
    row: (c) => ({ name: c.name, resourceGroup: c.resourceGroup, kind: c.kind, endpoint: c.documentEndpoint ?? '' }),
  },
  {
    service: 'az-keyvault',
    id: 'az_keyvault_list',
    description: 'List Key Vaults (names only, never secrets).',
    args: ['keyvault', 'list'],
    iamActions: ['Microsoft.KeyVault/vaults/read'],
    row: (k) => ({ name: k.name, resourceGroup: k.resourceGroup, location: k.location }),
  },
  {
    service: 'az-network',
    id: 'az_vnet_list',
    description: 'List virtual networks.',
    args: ['network', 'vnet', 'list'],
    iamActions: ['Microsoft.Network/virtualNetworks/read'],
    row: (n) => ({
      name: n.name,
      resourceGroup: n.resourceGroup,
      location: n.location,
      prefixes: (n.addressSpace?.addressPrefixes ?? []).join(', '),
    }),
  },
  {
    service: 'az-dns',
    id: 'az_dns_zone_list',
    description: 'List DNS zones.',
    args: ['network', 'dns', 'zone', 'list'],
    iamActions: ['Microsoft.Network/dnszones/read'],
    row: (z) => ({ name: z.name, resourceGroup: z.resourceGroup, records: z.numberOfRecordSets }),
  },
  {
    service: 'az-servicebus',
    id: 'az_servicebus_namespace_list',
    description: 'List Service Bus namespaces.',
    args: ['servicebus', 'namespace', 'list'],
    iamActions: ['Microsoft.ServiceBus/namespaces/read'],
    row: (n) => ({ name: n.name, resourceGroup: n.resourceGroup, sku: n.sku?.name ?? '', status: n.status ?? '' }),
  },
  {
    service: 'az-monitor',
    id: 'az_activity_log_list',
    description: 'List the last 50 activity log events of the past 7 days.',
    args: ['monitor', 'activity-log', 'list', '--offset', '7d', '--max-events', '50'],
    iamActions: ['Microsoft.Insights/eventtypes/values/read'],
    row: (e) => ({
      time: e.eventTimestamp,
      operation: e.operationName?.localizedValue ?? e.operationName?.value ?? '',
      status: e.status?.localizedValue ?? '',
      resource: lastSegment(e.resourceId ?? ''),
      caller: e.caller ?? '',
    }),
  },
  {
    service: 'az-rbac',
    id: 'az_role_assignment_list',
    description: 'List role assignments in the subscription.',
    args: ['role', 'assignment', 'list', '--all', '--fill-principal-name', 'false'],
    iamActions: ['Microsoft.Authorization/roleAssignments/read'],
    row: (a) => ({
      role: a.roleDefinitionName ?? lastSegment(a.roleDefinitionId ?? ''),
      principal: a.principalName || a.principalId,
      type: a.principalType ?? '',
      scope: a.scope,
    }),
  },
];

export const azureListActions: ViewAction[] = specs.map((spec) => ({
  id: spec.id,
  service: spec.service,
  level: 'view',
  mutating: false,
  listing: true,
  description: spec.description,
  inputSchema: z.object({}),
  iamActions: spec.iamActions,
  async read(_input, ctx) {
    const items = await azRead(ctx, spec.args);
    return Array.isArray(items) ? items.map(spec.row) : [];
  },
}));
