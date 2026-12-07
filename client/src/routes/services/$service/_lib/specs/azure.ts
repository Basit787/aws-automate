import {
  ActivityIcon,
  BoxesIcon,
  ContainerIcon,
  DatabaseIcon,
  FolderTreeIcon,
  GlobeIcon,
  HardDriveIcon,
  KeyRoundIcon,
  LayersIcon,
  MailIcon,
  NetworkIcon,
  PackageIcon,
  ServerIcon,
  ShieldCheckIcon,
  ZapIcon,
} from 'lucide-react';

import { AZURE_LOCATIONS } from '@/lib/regions';

import { listOnly } from './list-only';
import type { Field, FormSpec, Row, ServiceSpec } from './types';

const groupField: Field = {
  name: 'resourceGroup',
  label: 'Resource group',
  type: 'text',
  placeholder: 'my-rg',
};

const locationField: Field = {
  name: 'location',
  label: 'Location',
  type: 'select',
  options: AZURE_LOCATIONS,
  optional: true,
  hint: "optional, defaults to the account's location",
};

const fromRow = (r: Row) => {
  return { name: r.name, resourceGroup: r.resourceGroup };
};

const onRow = (
  actionId: string,
  label: string,
  level: FormSpec['level'],
  when?: (row: Row) => boolean,
): FormSpec => {
  return { actionId, label, level, fields: [], fromRow, when };
};

export const azureSpecs: Record<string, ServiceSpec> = {
  'az-resourcegroups': {
    icon: FolderTreeIcon,
    ...listOnly('Resource groups', ['name', 'location', 'state']),
    create: [
      {
        actionId: 'az_group_create',
        label: 'Create group',
        level: 'create',
        fields: [
          { name: 'name', label: 'Name', type: 'text', placeholder: 'my-rg' },
          locationField,
        ],
      },
    ],
    row: [
      {
        actionId: 'az_group_delete',
        label: 'Delete',
        level: 'delete',
        fields: [],
        fromRow: (r) => ({ name: r.name }),
      },
    ],
  },
  'az-storage': {
    icon: HardDriveIcon,
    ...listOnly('Storage accounts', [
      'name',
      'resourceGroup',
      'location',
      'kind',
      'sku',
    ]),
    create: [
      {
        actionId: 'az_storage_account_create',
        label: 'Create account',
        level: 'create',
        fields: [
          {
            name: 'name',
            label: 'Name',
            type: 'text',
            placeholder: 'mylogs123',
            hint: '3-24 lowercase letters and digits',
          },
          groupField,
          locationField,
          {
            name: 'sku',
            label: 'Redundancy',
            type: 'select',
            options: ['Standard_LRS', 'Standard_ZRS', 'Standard_GRS'],
            default: 'Standard_LRS',
          },
        ],
      },
    ],
    row: [
      {
        actionId: 'az_storage_container_create',
        label: 'New container',
        level: 'create',
        fields: [{ name: 'name', label: 'Container name', type: 'text' }],
        fromRow: (r) => ({ account: r.name, resourceGroup: r.resourceGroup }),
      },
      onRow('az_storage_account_delete', 'Delete', 'delete'),
    ],
  },
  'az-vm': {
    icon: ServerIcon,
    ...listOnly('Virtual machines', [
      'name',
      'resourceGroup',
      'location',
      'size',
      'power',
      'publicIp',
    ]),
    create: [
      {
        actionId: 'az_vm_create',
        label: 'Create VM',
        level: 'create',
        fields: [
          { name: 'name', label: 'Name', type: 'text', placeholder: 'web-1' },
          groupField,
          locationField,
          {
            name: 'image',
            label: 'Image',
            type: 'select',
            options: ['Ubuntu2204', 'Ubuntu2404', 'Debian11', 'Debian12'],
            default: 'Ubuntu2204',
          },
          {
            name: 'size',
            label: 'Size',
            type: 'text',
            default: 'Standard_B1s',
          },
          {
            name: 'adminUsername',
            label: 'Admin user',
            type: 'text',
            default: 'azureuser',
          },
          {
            name: 'sshPublicKey',
            label: 'SSH public key',
            type: 'textarea',
            optional: true,
            hint: 'optional, contents of ~/.ssh/id_ed25519.pub',
          },
        ],
      },
    ],
    row: [
      onRow(
        'az_vm_start',
        'Start',
        'edit',
        (r) => !/running/i.test(String(r.power)),
      ),
      onRow('az_vm_stop', 'Stop', 'edit', (r) =>
        /running/i.test(String(r.power)),
      ),
      onRow('az_vm_restart', 'Restart', 'edit', (r) =>
        /running/i.test(String(r.power)),
      ),
      onRow('az_vm_delete', 'Delete', 'delete'),
    ],
  },
  'az-webapp': {
    icon: GlobeIcon,
    ...listOnly('App Service web apps', [
      'name',
      'resourceGroup',
      'state',
      'url',
    ]),
    create: [
      {
        actionId: 'az_webapp_create',
        label: 'Create web app',
        level: 'create',
        fields: [
          {
            name: 'name',
            label: 'Name',
            type: 'text',
            hint: 'becomes <name>.azurewebsites.net',
          },
          groupField,
          {
            name: 'runtime',
            label: 'Runtime',
            type: 'select',
            options: [
              'NODE:20-lts',
              'NODE:22-lts',
              'PYTHON:3.12',
              'DOTNETCORE:8.0',
              'PHP:8.3',
            ],
            default: 'NODE:20-lts',
          },
          {
            name: 'sku',
            label: 'Plan size',
            type: 'select',
            options: ['F1', 'B1', 'B2', 'S1', 'P1v3'],
            default: 'B1',
          },
        ],
      },
    ],
    row: [
      onRow('az_webapp_restart', 'Restart', 'edit'),
      onRow('az_webapp_start', 'Start', 'edit', (r) => r.state !== 'Running'),
      onRow('az_webapp_stop', 'Stop', 'edit', (r) => r.state === 'Running'),
      onRow('az_webapp_delete', 'Delete', 'delete'),
    ],
  },
  'az-functionapp': {
    icon: ZapIcon,
    ...listOnly('Function apps', ['name', 'resourceGroup', 'state', 'url']),
    row: [
      onRow('az_functionapp_restart', 'Restart', 'edit'),
      onRow('az_functionapp_delete', 'Delete', 'delete'),
    ],
  },
  'az-containerapp': {
    icon: ContainerIcon,
    ...listOnly('Container Apps', ['name', 'resourceGroup', 'status', 'fqdn']),
    create: [
      {
        actionId: 'az_containerapp_deploy_image',
        label: 'Deploy image',
        level: 'create',
        fields: [
          { name: 'name', label: 'App name', type: 'text', placeholder: 'web' },
          {
            name: 'image',
            label: 'Image',
            type: 'text',
            placeholder: 'nginx:latest',
          },
          { name: 'targetPort', label: 'Port', type: 'number', default: 80 },
          { ...groupField, default: 'aa-apps' },
          locationField,
        ],
      },
      {
        actionId: 'az_containerapp_deploy_github',
        label: 'Deploy from GitHub',
        level: 'create',
        fields: [
          {
            name: 'repoUrl',
            label: 'GitHub repo',
            type: 'text',
            placeholder: 'https://github.com/owner/repo',
          },
          { name: 'branch', label: 'Branch', type: 'text', optional: true },
          { name: 'targetPort', label: 'Port', type: 'number', default: 3000 },
          { name: 'name', label: 'App name', type: 'text', optional: true },
          { ...groupField, default: 'aa-apps' },
          locationField,
        ],
      },
    ],
    row: [onRow('az_containerapp_delete', 'Delete', 'delete')],
  },
  'az-aks': {
    icon: BoxesIcon,
    ...listOnly('AKS clusters', [
      'name',
      'resourceGroup',
      'version',
      'power',
      'nodes',
    ]),
    row: [
      onRow('az_aks_start', 'Start', 'edit', (r) => r.power === 'Stopped'),
      onRow('az_aks_stop', 'Stop', 'edit', (r) => r.power === 'Running'),
      onRow('az_aks_delete', 'Delete', 'delete'),
    ],
  },
  'az-acr': {
    icon: PackageIcon,
    ...listOnly('Container registries', [
      'name',
      'resourceGroup',
      'loginServer',
      'sku',
    ]),
    create: [
      {
        actionId: 'az_acr_create',
        label: 'Create registry',
        level: 'create',
        fields: [
          {
            name: 'name',
            label: 'Name',
            type: 'text',
            hint: '5-50 letters and digits',
          },
          groupField,
          {
            name: 'sku',
            label: 'SKU',
            type: 'select',
            options: ['Basic', 'Standard', 'Premium'],
            default: 'Basic',
          },
        ],
      },
    ],
    row: [onRow('az_acr_delete', 'Delete', 'delete')],
  },
  'az-sql': {
    icon: DatabaseIcon,
    ...listOnly('SQL servers', ['name', 'resourceGroup', 'fqdn', 'version']),
    row: [onRow('az_sql_server_delete', 'Delete', 'delete')],
  },
  'az-cosmosdb': {
    icon: LayersIcon,
    ...listOnly('Cosmos DB accounts', [
      'name',
      'resourceGroup',
      'kind',
      'endpoint',
    ]),
    row: [onRow('az_cosmosdb_delete', 'Delete', 'delete')],
  },
  'az-keyvault': {
    icon: KeyRoundIcon,
    ...listOnly('Key Vaults', ['name', 'resourceGroup', 'location']),
    create: [
      {
        actionId: 'az_keyvault_create',
        label: 'Create vault',
        level: 'create',
        fields: [
          {
            name: 'name',
            label: 'Name',
            type: 'text',
            hint: '3-24 letters, digits and -',
          },
          groupField,
          locationField,
        ],
      },
    ],
    row: [onRow('az_keyvault_delete', 'Delete', 'delete')],
  },
  'az-network': {
    icon: NetworkIcon,
    ...listOnly('Virtual networks', [
      'name',
      'resourceGroup',
      'location',
      'prefixes',
    ]),
    create: [
      {
        actionId: 'az_vnet_create',
        label: 'Create network',
        level: 'create',
        fields: [
          { name: 'name', label: 'Name', type: 'text' },
          groupField,
          locationField,
          {
            name: 'addressPrefix',
            label: 'Address space',
            type: 'text',
            default: '10.0.0.0/16',
          },
          {
            name: 'subnetPrefix',
            label: 'Subnet',
            type: 'text',
            default: '10.0.0.0/24',
          },
        ],
      },
    ],
    row: [onRow('az_vnet_delete', 'Delete', 'delete')],
  },
  'az-dns': {
    icon: GlobeIcon,
    ...listOnly('DNS zones', ['name', 'resourceGroup', 'records']),
    create: [
      {
        actionId: 'az_dns_zone_create',
        label: 'Create zone',
        level: 'create',
        fields: [
          {
            name: 'name',
            label: 'Domain',
            type: 'text',
            placeholder: 'example.com',
          },
          groupField,
        ],
      },
    ],
    row: [onRow('az_dns_zone_delete', 'Delete', 'delete')],
  },
  'az-servicebus': {
    icon: MailIcon,
    ...listOnly('Service Bus namespaces', [
      'name',
      'resourceGroup',
      'sku',
      'status',
    ]),
    create: [
      {
        actionId: 'az_servicebus_namespace_create',
        label: 'Create namespace',
        level: 'create',
        fields: [
          {
            name: 'name',
            label: 'Name',
            type: 'text',
            hint: '6-50 letters, digits and -',
          },
          groupField,
          locationField,
          {
            name: 'sku',
            label: 'SKU',
            type: 'select',
            options: ['Basic', 'Standard', 'Premium'],
            default: 'Basic',
          },
        ],
      },
    ],
    row: [
      {
        actionId: 'az_servicebus_queue_create',
        label: 'New queue',
        level: 'create',
        fields: [{ name: 'name', label: 'Queue name', type: 'text' }],
        fromRow: (r) => ({ namespace: r.name, resourceGroup: r.resourceGroup }),
      },
      onRow('az_servicebus_namespace_delete', 'Delete', 'delete'),
    ],
  },
  'az-monitor': {
    icon: ActivityIcon,
    ...listOnly('Activity log (7 days)', [
      'time',
      'operation',
      'status',
      'resource',
      'caller',
    ]),
  },
  'az-rbac': {
    icon: ShieldCheckIcon,
    ...listOnly('Role assignments', ['role', 'principal', 'type', 'scope']),
  },
};
