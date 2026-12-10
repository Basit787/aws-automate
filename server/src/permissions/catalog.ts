import type { Provider } from '../aws/types.js';

export const LEVELS = ['view', 'create', 'edit', 'delete'] as const;
export type Level = (typeof LEVELS)[number];

export type ServiceId =
  | 's3'
  | 'ec2'
  | 'lambda'
  | 'ecs'
  | 'ecr'
  | 'rds'
  | 'dynamodb'
  | 'cloudfront'
  | 'iam'
  | 'sns'
  | 'sqs'
  | 'cloudwatch'
  | 'route53'
  | 'apigateway'
  | 'secretsmanager'
  | 'athena'
  | 'kinesis'
  | 'events'
  | 'ssm'
  | 'az-resourcegroups'
  | 'az-storage'
  | 'az-vm'
  | 'az-webapp'
  | 'az-functionapp'
  | 'az-containerapp'
  | 'az-aks'
  | 'az-acr'
  | 'az-sql'
  | 'az-cosmosdb'
  | 'az-keyvault'
  | 'az-network'
  | 'az-dns'
  | 'az-servicebus'
  | 'az-monitor'
  | 'az-rbac';

export type CatalogEntry = {
  /** defaults to aws */
  provider?: Provider;
  name: string;
  hasPage: boolean;
  /** IAM actions (AWS) or RBAC operations (Azure) */
  levels: Record<Level, string[]>;
  /** aws / az CLI args for a cheap read used when simulation isn't possible */
  probe: string[];
};

const azure = (
  name: string,
  levels: Record<Level, string[]>,
  probe: string[],
): CatalogEntry => ({ provider: 'azure', name, hasPage: true, levels, probe });

const AZURE_CATALOG: Record<Extract<ServiceId, `az-${string}`>, CatalogEntry> = {
  'az-resourcegroups': azure(
    'Resource groups',
    {
      view: ['Microsoft.Resources/subscriptions/resourceGroups/read'],
      create: ['Microsoft.Resources/subscriptions/resourceGroups/write'],
      edit: ['Microsoft.Resources/subscriptions/resourceGroups/write'],
      delete: ['Microsoft.Resources/subscriptions/resourceGroups/delete'],
    },
    ['group', 'list', '--query', '[0].name'],
  ),
  'az-storage': azure(
    'Storage accounts',
    {
      view: ['Microsoft.Storage/storageAccounts/read'],
      create: [
        'Microsoft.Storage/storageAccounts/write',
        'Microsoft.Storage/storageAccounts/blobServices/containers/write',
      ],
      edit: ['Microsoft.Storage/storageAccounts/write'],
      delete: [
        'Microsoft.Storage/storageAccounts/delete',
        'Microsoft.Storage/storageAccounts/blobServices/containers/delete',
      ],
    },
    ['storage', 'account', 'list', '--query', '[0].name'],
  ),
  'az-vm': azure(
    'Virtual machines',
    {
      view: ['Microsoft.Compute/virtualMachines/read'],
      create: [
        'Microsoft.Compute/virtualMachines/write',
        'Microsoft.Network/networkInterfaces/write',
        'Microsoft.Network/publicIPAddresses/write',
        'Microsoft.Network/virtualNetworks/write',
        'Microsoft.Network/networkSecurityGroups/write',
      ],
      edit: [
        'Microsoft.Compute/virtualMachines/start/action',
        'Microsoft.Compute/virtualMachines/deallocate/action',
        'Microsoft.Compute/virtualMachines/restart/action',
      ],
      delete: ['Microsoft.Compute/virtualMachines/delete'],
    },
    ['vm', 'list', '--query', '[0].name'],
  ),
  'az-webapp': azure(
    'App Service',
    {
      view: ['Microsoft.Web/sites/read', 'Microsoft.Web/serverfarms/read'],
      create: ['Microsoft.Web/sites/write', 'Microsoft.Web/serverfarms/write'],
      edit: [
        'Microsoft.Web/sites/restart/action',
        'Microsoft.Web/sites/start/action',
        'Microsoft.Web/sites/stop/action',
      ],
      delete: ['Microsoft.Web/sites/delete'],
    },
    ['webapp', 'list', '--query', '[0].name'],
  ),
  'az-functionapp': azure(
    'Function apps',
    {
      view: ['Microsoft.Web/sites/read'],
      create: ['Microsoft.Web/sites/write'],
      edit: ['Microsoft.Web/sites/restart/action'],
      delete: ['Microsoft.Web/sites/delete'],
    },
    ['functionapp', 'list', '--query', '[0].name'],
  ),
  'az-containerapp': azure(
    'Container Apps',
    {
      view: ['Microsoft.App/containerApps/read', 'Microsoft.App/managedEnvironments/read'],
      create: ['Microsoft.App/containerApps/write', 'Microsoft.App/managedEnvironments/write'],
      edit: ['Microsoft.App/containerApps/write'],
      delete: ['Microsoft.App/containerApps/delete'],
    },
    ['containerapp', 'list', '--query', '[0].name'],
  ),
  'az-aks': azure(
    'Kubernetes (AKS)',
    {
      view: ['Microsoft.ContainerService/managedClusters/read'],
      create: ['Microsoft.ContainerService/managedClusters/write'],
      edit: [
        'Microsoft.ContainerService/managedClusters/start/action',
        'Microsoft.ContainerService/managedClusters/stop/action',
      ],
      delete: ['Microsoft.ContainerService/managedClusters/delete'],
    },
    ['aks', 'list', '--query', '[0].name'],
  ),
  'az-acr': azure(
    'Container Registry',
    {
      view: ['Microsoft.ContainerRegistry/registries/read'],
      create: ['Microsoft.ContainerRegistry/registries/write'],
      edit: ['Microsoft.ContainerRegistry/registries/write'],
      delete: ['Microsoft.ContainerRegistry/registries/delete'],
    },
    ['acr', 'list', '--query', '[0].name'],
  ),
  'az-sql': azure(
    'SQL Database',
    {
      view: ['Microsoft.Sql/servers/read', 'Microsoft.Sql/servers/databases/read'],
      create: ['Microsoft.Sql/servers/write', 'Microsoft.Sql/servers/databases/write'],
      edit: ['Microsoft.Sql/servers/databases/write'],
      delete: ['Microsoft.Sql/servers/delete', 'Microsoft.Sql/servers/databases/delete'],
    },
    ['sql', 'server', 'list', '--query', '[0].name'],
  ),
  'az-cosmosdb': azure(
    'Cosmos DB',
    {
      view: ['Microsoft.DocumentDB/databaseAccounts/read'],
      create: ['Microsoft.DocumentDB/databaseAccounts/write'],
      edit: ['Microsoft.DocumentDB/databaseAccounts/write'],
      delete: ['Microsoft.DocumentDB/databaseAccounts/delete'],
    },
    ['cosmosdb', 'list', '--query', '[0].name'],
  ),
  'az-keyvault': azure(
    'Key Vault',
    {
      view: ['Microsoft.KeyVault/vaults/read'],
      create: ['Microsoft.KeyVault/vaults/write'],
      edit: ['Microsoft.KeyVault/vaults/write'],
      delete: ['Microsoft.KeyVault/vaults/delete'],
    },
    ['keyvault', 'list', '--query', '[0].name'],
  ),
  'az-network': azure(
    'Virtual networks',
    {
      view: ['Microsoft.Network/virtualNetworks/read'],
      create: ['Microsoft.Network/virtualNetworks/write'],
      edit: ['Microsoft.Network/virtualNetworks/write'],
      delete: ['Microsoft.Network/virtualNetworks/delete'],
    },
    ['network', 'vnet', 'list', '--query', '[0].name'],
  ),
  'az-dns': azure(
    'DNS zones',
    {
      view: ['Microsoft.Network/dnszones/read'],
      create: ['Microsoft.Network/dnszones/write'],
      edit: ['Microsoft.Network/dnszones/write'],
      delete: ['Microsoft.Network/dnszones/delete'],
    },
    ['network', 'dns', 'zone', 'list', '--query', '[0].name'],
  ),
  'az-servicebus': azure(
    'Service Bus',
    {
      view: ['Microsoft.ServiceBus/namespaces/read'],
      create: ['Microsoft.ServiceBus/namespaces/write', 'Microsoft.ServiceBus/namespaces/queues/write'],
      edit: ['Microsoft.ServiceBus/namespaces/write'],
      delete: ['Microsoft.ServiceBus/namespaces/delete'],
    },
    ['servicebus', 'namespace', 'list', '--query', '[0].name'],
  ),
  'az-monitor': azure(
    'Monitor',
    {
      view: ['Microsoft.Insights/eventtypes/values/read', 'Microsoft.Insights/metricAlerts/read'],
      create: ['Microsoft.Insights/metricAlerts/write'],
      edit: ['Microsoft.Insights/metricAlerts/write'],
      delete: ['Microsoft.Insights/metricAlerts/delete'],
    },
    ['monitor', 'metrics', 'alert', 'list', '--query', '[0].name'],
  ),
  'az-rbac': azure(
    'Access control (IAM)',
    {
      view: ['Microsoft.Authorization/roleAssignments/read', 'Microsoft.Authorization/roleDefinitions/read'],
      create: ['Microsoft.Authorization/roleAssignments/write'],
      edit: ['Microsoft.Authorization/roleAssignments/write'],
      delete: ['Microsoft.Authorization/roleAssignments/delete'],
    },
    ['role', 'assignment', 'list', '--query', '[0].id'],
  ),
};

export const CATALOG: Record<ServiceId, CatalogEntry> = {
  ...AZURE_CATALOG,
  s3: {
    name: 'S3',
    hasPage: true,
    levels: {
      view: ['s3:ListAllMyBuckets', 's3:ListBucket'],
      create: ['s3:CreateBucket', 's3:PutBucketPublicAccessBlock'],
      edit: ['s3:PutBucketVersioning'],
      delete: ['s3:DeleteBucket', 's3:DeleteObject'],
    },
    probe: ['s3api', 'list-buckets', '--max-items', '1'],
  },
  ec2: {
    name: 'EC2',
    hasPage: true,
    levels: {
      view: [
        'ec2:DescribeInstances',
        'ec2:DescribeVpcs',
        'ec2:DescribeSubnets',
        'ssm:GetParameters',
      ],
      create: ['ec2:RunInstances', 'ec2:CreateTags'],
      edit: ['ec2:StartInstances', 'ec2:StopInstances', 'ec2:RebootInstances'],
      delete: ['ec2:TerminateInstances'],
    },
    probe: ['ec2', 'describe-instances', '--max-results', '5'],
  },
  lambda: {
    name: 'Lambda',
    hasPage: true,
    levels: {
      view: ['lambda:ListFunctions', 'lambda:GetFunction'],
      create: ['lambda:CreateFunction', 'iam:PassRole'],
      edit: ['lambda:UpdateFunctionCode', 'lambda:UpdateFunctionConfiguration'],
      delete: ['lambda:DeleteFunction'],
    },
    probe: ['lambda', 'list-functions', '--max-items', '1'],
  },
  ecs: {
    name: 'ECS',
    hasPage: true,
    levels: {
      view: [
        'ecs:ListClusters',
        'ecs:DescribeClusters',
        'ecs:ListServices',
        'ecs:DescribeServices',
        'ecs:ListTasks',
        'ecs:DescribeTasks',
      ],
      create: [
        'ecs:CreateCluster',
        'ecs:RegisterTaskDefinition',
        'ecs:CreateService',
        'iam:PassRole',
      ],
      edit: ['ecs:UpdateService'],
      delete: ['ecs:DeleteService', 'ecs:DeleteCluster'],
    },
    probe: ['ecs', 'list-clusters', '--max-items', '1'],
  },
  ecr: {
    name: 'ECR',
    hasPage: true,
    levels: {
      view: ['ecr:DescribeRepositories', 'ecr:GetAuthorizationToken'],
      create: [
        'ecr:CreateRepository',
        'ecr:InitiateLayerUpload',
        'ecr:UploadLayerPart',
        'ecr:CompleteLayerUpload',
        'ecr:PutImage',
        'ecr:BatchCheckLayerAvailability',
      ],
      edit: ['ecr:PutLifecyclePolicy'],
      delete: ['ecr:DeleteRepository'],
    },
    probe: ['ecr', 'describe-repositories', '--max-items', '1'],
  },
  rds: {
    name: 'RDS',
    hasPage: true,
    levels: {
      view: ['rds:DescribeDBInstances'],
      create: ['rds:CreateDBInstance'],
      edit: ['rds:ModifyDBInstance'],
      delete: ['rds:DeleteDBInstance'],
    },
    probe: ['rds', 'describe-db-instances', '--max-records', '20'],
  },
  dynamodb: {
    name: 'DynamoDB',
    hasPage: true,
    levels: {
      view: ['dynamodb:ListTables', 'dynamodb:DescribeTable'],
      create: ['dynamodb:CreateTable'],
      edit: ['dynamodb:UpdateTable'],
      delete: ['dynamodb:DeleteTable'],
    },
    probe: ['dynamodb', 'list-tables', '--max-items', '1'],
  },
  cloudfront: {
    name: 'CloudFront',
    hasPage: true,
    levels: {
      view: ['cloudfront:ListDistributions'],
      create: ['cloudfront:CreateDistribution'],
      edit: ['cloudfront:UpdateDistribution'],
      delete: ['cloudfront:DeleteDistribution'],
    },
    probe: ['cloudfront', 'list-distributions', '--max-items', '1'],
  },
  iam: {
    name: 'IAM',
    hasPage: true,
    levels: {
      view: ['iam:GetUser', 'iam:GetRole', 'iam:ListRoles'],
      create: ['iam:CreateRole', 'iam:AttachRolePolicy'],
      edit: ['iam:UpdateRole'],
      delete: ['iam:DeleteRole'],
    },
    probe: ['iam', 'get-user'],
  },
  sns: {
    name: 'SNS',
    hasPage: true,
    levels: {
      view: ['sns:ListTopics'],
      create: ['sns:CreateTopic'],
      edit: ['sns:SetTopicAttributes'],
      delete: ['sns:DeleteTopic'],
    },
    probe: ['sns', 'list-topics'],
  },
  sqs: {
    name: 'SQS',
    hasPage: true,
    levels: {
      view: ['sqs:ListQueues'],
      create: ['sqs:CreateQueue'],
      edit: ['sqs:SetQueueAttributes'],
      delete: ['sqs:DeleteQueue'],
    },
    probe: ['sqs', 'list-queues', '--max-results', '1'],
  },
  cloudwatch: {
    name: 'CloudWatch',
    hasPage: true,
    levels: {
      view: ['cloudwatch:ListDashboards', 'logs:DescribeLogGroups'],
      create: ['cloudwatch:PutMetricAlarm', 'logs:CreateLogGroup'],
      edit: ['cloudwatch:PutDashboard'],
      delete: ['cloudwatch:DeleteAlarms', 'logs:DeleteLogGroup'],
    },
    probe: ['cloudwatch', 'list-dashboards'],
  },
  route53: {
    name: 'Route 53',
    hasPage: true,
    levels: {
      view: ['route53:ListHostedZones'],
      create: ['route53:CreateHostedZone'],
      edit: ['route53:ChangeResourceRecordSets'],
      delete: ['route53:DeleteHostedZone'],
    },
    probe: ['route53', 'list-hosted-zones', '--max-items', '1'],
  },
  apigateway: {
    name: 'API Gateway',
    hasPage: true,
    levels: {
      view: ['apigateway:GET'],
      create: ['apigateway:POST'],
      edit: ['apigateway:PATCH', 'apigateway:PUT'],
      delete: ['apigateway:DELETE'],
    },
    probe: ['apigateway', 'get-rest-apis', '--limit', '1'],
  },
  secretsmanager: {
    name: 'Secrets Manager',
    hasPage: true,
    levels: {
      view: ['secretsmanager:ListSecrets'],
      create: ['secretsmanager:CreateSecret'],
      edit: ['secretsmanager:UpdateSecret'],
      delete: ['secretsmanager:DeleteSecret'],
    },
    probe: ['secretsmanager', 'list-secrets', '--max-results', '1'],
  },
  athena: {
    name: 'Athena',
    hasPage: true,
    levels: {
      view: ['athena:ListWorkGroups'],
      create: ['athena:CreateWorkGroup'],
      edit: ['athena:UpdateWorkGroup'],
      delete: ['athena:DeleteWorkGroup'],
    },
    probe: ['athena', 'list-work-groups', '--max-results', '1'],
  },
  kinesis: {
    name: 'Kinesis',
    hasPage: true,
    levels: {
      view: ['kinesis:ListStreams'],
      create: ['kinesis:CreateStream'],
      edit: ['kinesis:UpdateShardCount'],
      delete: ['kinesis:DeleteStream'],
    },
    probe: ['kinesis', 'list-streams', '--max-items', '1'],
  },
  events: {
    name: 'EventBridge',
    hasPage: true,
    levels: {
      view: ['events:ListEventBuses'],
      create: ['events:CreateEventBus'],
      edit: ['events:PutRule'],
      delete: ['events:DeleteEventBus'],
    },
    probe: ['events', 'list-event-buses', '--limit', '1'],
  },
  ssm: {
    name: 'SSM Parameter Store',
    hasPage: true,
    levels: {
      view: ['ssm:DescribeParameters'],
      create: ['ssm:PutParameter'],
      edit: ['ssm:PutParameter'],
      delete: ['ssm:DeleteParameter'],
    },
    probe: ['ssm', 'describe-parameters', '--max-results', '1'],
  },
};

export const SERVICE_IDS = Object.keys(CATALOG) as ServiceId[];

export const providerOfService = (id: ServiceId): Provider =>
  CATALOG[id]?.provider ?? 'aws';

export function servicesFor(provider: Provider): ServiceId[] {
  return SERVICE_IDS.filter((s) => providerOfService(s) === provider);
}

/** Extra IAM actions used by built-in actions beyond the catalog levels (e.g. the ECS deploy). */
export const EXTRA_ACTIONS: string[] = [
  'ec2:CreateSecurityGroup',
  'ec2:AuthorizeSecurityGroupIngress',
  'ec2:DescribeNetworkInterfaces',
  'ec2:DescribeSecurityGroups',
  'iam:ListUsers',
  'iam:ListGroups',
  'iam:CreateUser',
  'iam:AttachUserPolicy',
  'iam:AddUserToGroup',
  'iam:DeleteUser',
  'iam:DetachUserPolicy',
  'iam:DeleteUserPolicy',
  'iam:DeleteAccessKey',
  'iam:RemoveUserFromGroup',
  'iam:DeleteLoginProfile',
  'iam:DetachRolePolicy',
  'iam:DeleteRolePolicy',
  'iam:RemoveRoleFromInstanceProfile',
  'iam:CreateGroup',
  'iam:AttachGroupPolicy',
  'iam:DeleteGroup',
  'iam:DetachGroupPolicy',
  'iam:DeleteGroupPolicy',
  'iam:ListAttachedRolePolicies',
  'iam:ListPolicies',
  's3:PutObject',
];

/** Extra Azure operations used by built-in actions beyond the catalog levels. */
export const AZURE_EXTRA_ACTIONS: string[] = [
  'Microsoft.ContainerRegistry/registries/listCredentials/action',
  'Microsoft.ContainerRegistry/registries/scheduleRun/action',
  'Microsoft.Web/serverfarms/write',
];

export function allCatalogActions(provider: Provider = 'aws'): string[] {
  const set = new Set<string>(provider === 'azure' ? AZURE_EXTRA_ACTIONS : EXTRA_ACTIONS);
  for (const s of servicesFor(provider))
    for (const l of LEVELS) for (const a of CATALOG[s].levels[l]) set.add(a);
  return [...set];
}
