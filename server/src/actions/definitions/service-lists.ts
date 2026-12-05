import { z } from 'zod';
import type { ServiceId } from '../../permissions/catalog.js';
import { awsRead } from '../lib/helpers.js';
import { getPath } from '../lib/path.js';
import type { ViewAction } from '../types.js';

type ListSpec = {
  service: ServiceId;
  id: string;
  description: string;
  args: string[];
  itemsPath: string;
  iamActions: string[];
  row: (item: any) => Record<string, unknown>;
};

const lastSegment = (value: string) =>
  value.split(/[:/]/).filter(Boolean).pop() ?? value;

const specs: ListSpec[] = [
  {
    service: 'ecr',
    id: 'ecr_list_repositories',
    description: 'List ECR repositories.',
    args: ['ecr', 'describe-repositories'],
    itemsPath: 'repositories',
    iamActions: ['ecr:DescribeRepositories'],
    row: (r) => ({
      name: r.repositoryName,
      uri: r.repositoryUri,
      created: r.createdAt,
    }),
  },
  {
    service: 'rds',
    id: 'rds_list_instances',
    description: 'List RDS database instances.',
    args: ['rds', 'describe-db-instances'],
    itemsPath: 'DBInstances',
    iamActions: ['rds:DescribeDBInstances'],
    row: (d) => ({
      id: d.DBInstanceIdentifier,
      engine: `${d.Engine} ${d.EngineVersion ?? ''}`.trim(),
      status: d.DBInstanceStatus,
      class: d.DBInstanceClass,
      endpoint: d.Endpoint?.Address ?? '',
    }),
  },
  {
    service: 'dynamodb',
    id: 'dynamodb_list_tables',
    description: 'List DynamoDB tables.',
    args: ['dynamodb', 'list-tables'],
    itemsPath: 'TableNames',
    iamActions: ['dynamodb:ListTables'],
    row: (name) => ({ name }),
  },
  {
    service: 'cloudfront',
    id: 'cloudfront_list_distributions',
    description: 'List CloudFront distributions.',
    args: ['cloudfront', 'list-distributions'],
    itemsPath: 'DistributionList.Items',
    iamActions: ['cloudfront:ListDistributions'],
    row: (d) => ({
      id: d.Id,
      domain: d.DomainName,
      status: d.Status,
      enabled: d.Enabled,
    }),
  },
  {
    service: 'iam',
    id: 'iam_list_users',
    description: 'List IAM users.',
    args: ['iam', 'list-users'],
    itemsPath: 'Users',
    iamActions: ['iam:GetUser'],
    row: (u) => ({ name: u.UserName, arn: u.Arn, created: u.CreateDate }),
  },
  {
    service: 'sns',
    id: 'sns_list_topics',
    description: 'List SNS topics.',
    args: ['sns', 'list-topics'],
    itemsPath: 'Topics',
    iamActions: ['sns:ListTopics'],
    row: (t) => ({ name: lastSegment(t.TopicArn), arn: t.TopicArn }),
  },
  {
    service: 'sqs',
    id: 'sqs_list_queues',
    description: 'List SQS queues.',
    args: ['sqs', 'list-queues'],
    itemsPath: 'QueueUrls',
    iamActions: ['sqs:ListQueues'],
    row: (url) => ({ name: lastSegment(url), url }),
  },
  {
    service: 'cloudwatch',
    id: 'logs_list_log_groups',
    description: 'List CloudWatch log groups.',
    args: ['logs', 'describe-log-groups'],
    itemsPath: 'logGroups',
    iamActions: ['logs:DescribeLogGroups'],
    row: (g) => ({
      name: g.logGroupName,
      retentionDays: g.retentionInDays ?? 'never expires',
      storedBytes: g.storedBytes ?? 0,
    }),
  },
  {
    service: 'route53',
    id: 'route53_list_hosted_zones',
    description: 'List Route 53 hosted zones.',
    args: ['route53', 'list-hosted-zones'],
    itemsPath: 'HostedZones',
    iamActions: ['route53:ListHostedZones'],
    row: (z) => ({
      name: z.Name,
      id: lastSegment(z.Id),
      records: z.ResourceRecordSetCount,
      private: z.Config?.PrivateZone ?? false,
    }),
  },
  {
    service: 'apigateway',
    id: 'apigateway_list_rest_apis',
    description: 'List API Gateway REST APIs.',
    args: ['apigateway', 'get-rest-apis'],
    itemsPath: 'items',
    iamActions: ['apigateway:GET'],
    row: (a) => ({ id: a.id, name: a.name, created: a.createdDate }),
  },
  {
    service: 'secretsmanager',
    id: 'secretsmanager_list_secrets',
    description: 'List Secrets Manager secrets (names only, never values).',
    args: ['secretsmanager', 'list-secrets'],
    itemsPath: 'SecretList',
    iamActions: ['secretsmanager:ListSecrets'],
    row: (s) => ({
      name: s.Name,
      arn: s.ARN,
      changed: s.LastChangedDate ?? '',
    }),
  },
  {
    service: 'athena',
    id: 'athena_list_work_groups',
    description: 'List Athena workgroups.',
    args: ['athena', 'list-work-groups'],
    itemsPath: 'WorkGroups',
    iamActions: ['athena:ListWorkGroups'],
    row: (w) => ({
      name: w.Name,
      state: w.State,
      created: w.CreationTime ?? '',
    }),
  },
  {
    service: 'kinesis',
    id: 'kinesis_list_streams',
    description: 'List Kinesis data streams.',
    args: ['kinesis', 'list-streams'],
    itemsPath: 'StreamNames',
    iamActions: ['kinesis:ListStreams'],
    row: (name) => ({ name }),
  },
  {
    service: 'events',
    id: 'events_list_event_buses',
    description: 'List EventBridge event buses.',
    args: ['events', 'list-event-buses'],
    itemsPath: 'EventBuses',
    iamActions: ['events:ListEventBuses'],
    row: (b) => ({ name: b.Name, arn: b.Arn }),
  },
  {
    service: 'ssm',
    id: 'ssm_list_parameters',
    description:
      'List SSM Parameter Store parameters (names only, never values).',
    args: ['ssm', 'describe-parameters'],
    itemsPath: 'Parameters',
    iamActions: ['ssm:DescribeParameters'],
    row: (p) => ({
      name: p.Name,
      type: p.Type,
      modified: p.LastModifiedDate ?? '',
    }),
  },
];

export const serviceListActions: ViewAction[] = specs.map((spec) => ({
  id: spec.id,
  service: spec.service,
  level: 'view',
  mutating: false,
  listing: true,
  description: spec.description,
  inputSchema: z.object({}),
  iamActions: spec.iamActions,
  async read(_input, ctx) {
    const out = await awsRead(ctx, spec.args);
    const items = getPath(out, spec.itemsPath);
    return Array.isArray(items) ? items.map(spec.row) : [];
  },
}));
