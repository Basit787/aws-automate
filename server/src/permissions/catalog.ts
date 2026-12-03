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
  | 'secretsmanager';

export type CatalogEntry = {
  name: string;
  hasPage: boolean;
  levels: Record<Level, string[]>;
  /** aws CLI args for a cheap read used when simulation isn't possible */
  probe: string[];
};

export const CATALOG: Record<ServiceId, CatalogEntry> = {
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
      view: ['ec2:DescribeInstances', 'ec2:DescribeVpcs', 'ec2:DescribeSubnets', 'ssm:GetParameters'],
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
      create: ['ecs:CreateCluster', 'ecs:RegisterTaskDefinition', 'ecs:CreateService', 'iam:PassRole'],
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
};

export const SERVICE_IDS = Object.keys(CATALOG) as ServiceId[];

/** Extra IAM actions used by built-in actions beyond the catalog levels (e.g. the ECS deploy). */
export const EXTRA_ACTIONS: string[] = [
  'ec2:CreateSecurityGroup',
  'ec2:AuthorizeSecurityGroupIngress',
  'ec2:DescribeNetworkInterfaces',
  'ec2:DescribeSecurityGroups',
];

export function allCatalogActions(): string[] {
  const set = new Set<string>(EXTRA_ACTIONS);
  for (const s of SERVICE_IDS) for (const l of LEVELS) for (const a of CATALOG[s].levels[l]) set.add(a);
  return [...set];
}
