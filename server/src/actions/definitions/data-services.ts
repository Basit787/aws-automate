import { z } from 'zod';
import { awsRead, awsTry, isNotFound, write } from '../lib/helpers.js';
import { type Action, type ActionCtx, ActionError } from '../types.js';

const queueName = z
  .string()
  .regex(
    /^[A-Za-z0-9_-]{1,75}(\.fifo)?$/,
    'queue names are 1-80 chars: letters, digits, - and _',
  );
const topicName = z
  .string()
  .regex(
    /^[A-Za-z0-9_-]{1,256}$/,
    'topic names are 1-256 chars: letters, digits, - and _',
  );
const tableName = z
  .string()
  .regex(
    /^[A-Za-z0-9_.-]{3,255}$/,
    'table names are 3-255 chars: letters, digits, _ . -',
  );
export const secretName = z
  .string()
  .regex(
    /^[A-Za-z0-9/_+=.@-]{1,512}$/,
    'secret names use letters, digits and /_+=.@-',
  );
const envKey = z
  .string()
  .regex(
    /^[A-Za-z_][A-Za-z0-9_]{0,254}$/,
    'keys are env var names: letters, digits and _, not starting with a digit',
  );

/** Lets a role read one secret: the secret's ARN plus an inline policy step scoped to it. */
export async function secretGrant(
  ctx: ActionCtx,
  secret: string,
  roleName: string,
): Promise<{ arn: string; step: ReturnType<typeof write> }> {
  const out = await awsRead<{ ARN: string }>(
    ctx,
    ['secretsmanager', 'describe-secret', '--secret-id', secret],
    `Looking up secret ${secret}`,
  );
  const policy = JSON.stringify({
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Action: 'secretsmanager:GetSecretValue',
        Resource: out.ARN,
      },
    ],
  });
  return {
    arn: out.ARN,
    step: write('secret-grant', `Let role ${roleName} read secret ${secret}`, [
      'iam',
      'put-role-policy',
      '--role-name',
      roleName,
      '--policy-name',
      `aa-read-${secret.replace(/[^\w+=,.@-]/g, '-')}`.slice(0, 128),
      '--policy-document',
      policy,
    ]),
  };
}

/** Key names of a key/value secret; its values never leave this function. */
export async function secretKeys(
  ctx: ActionCtx,
  secretArn: string,
): Promise<string[]> {
  const out = await awsRead<{ SecretString?: string }>(
    ctx,
    ['secretsmanager', 'get-secret-value', '--secret-id', secretArn],
    'Reading the secret keys',
  );
  let parsed: unknown;
  try {
    parsed = JSON.parse(out.SecretString ?? '');
  } catch {
    parsed = undefined;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
    throw new ActionError('The secret is not a key/value secret.');
  return Object.keys(parsed).sort();
}

const logGroupName = z
  .string()
  .regex(
    /^[A-Za-z0-9_\-/.#]{1,512}$/,
    'log group names use letters, digits and _-/.#',
  );
const simpleName = z
  .string()
  .regex(
    /^[A-Za-z0-9_.-]{1,128}$/,
    'names are 1-128 chars: letters, digits, _ . -',
  );
const parameterName = z
  .string()
  .regex(
    /^[A-Za-z0-9_./-]{1,1011}$/,
    'parameter names use letters, digits and _./-',
  );

export const dataServiceActions: Action[] = [
  {
    id: 'sqs_create_queue',
    service: 'sqs',
    level: 'create',
    mutating: true,
    description: 'Create an SQS queue (standard, or FIFO when fifo is true).',
    inputSchema: z.object({ name: queueName, fifo: z.boolean().optional() }),
    iamActions: ['sqs:CreateQueue'],
    async prepare(input, ctx) {
      const name =
        input.fifo && !input.name.endsWith('.fifo')
          ? `${input.name}.fifo`
          : input.name;
      const existing = await awsTry(ctx, [
        'sqs',
        'get-queue-url',
        '--queue-name',
        name,
      ]);
      if (existing.exitCode === 0)
        throw new ActionError(`Queue ${name} already exists.`);
      const args = ['sqs', 'create-queue', '--queue-name', name];
      if (name.endsWith('.fifo')) args.push('--attributes', 'FifoQueue=true');
      return {
        actionId: 'sqs_create_queue',
        input,
        title: `Create queue ${name}`,
        destructive: false,
        facts: [`Queue ${name} does not exist yet`],
        steps: [write('create', `Create queue ${name}`, args)],
      };
    },
  },
  {
    id: 'sqs_delete_queue',
    service: 'sqs',
    level: 'delete',
    mutating: true,
    description: 'Delete an SQS queue and every message in it.',
    inputSchema: z.object({ name: queueName }),
    iamActions: ['sqs:DeleteQueue'],
    async prepare(input, ctx) {
      const out = await awsRead<{ QueueUrl: string }>(
        ctx,
        ['sqs', 'get-queue-url', '--queue-name', input.name],
        `Looking up queue ${input.name}`,
      );
      return {
        actionId: 'sqs_delete_queue',
        input,
        title: `Delete queue ${input.name}`,
        destructive: true,
        facts: [`Queue URL ${out.QueueUrl}`],
        steps: [
          write('delete', `Delete queue ${input.name}`, [
            'sqs',
            'delete-queue',
            '--queue-url',
            out.QueueUrl,
          ]),
        ],
      };
    },
  },
  {
    id: 'sns_create_topic',
    service: 'sns',
    level: 'create',
    mutating: true,
    description: 'Create an SNS topic.',
    inputSchema: z.object({ name: topicName }),
    iamActions: ['sns:CreateTopic'],
    async prepare(input) {
      return {
        actionId: 'sns_create_topic',
        input,
        title: `Create topic ${input.name}`,
        destructive: false,
        facts: [],
        steps: [
          write('create', `Create topic ${input.name}`, [
            'sns',
            'create-topic',
            '--name',
            input.name,
          ]),
        ],
      };
    },
  },
  {
    id: 'sns_delete_topic',
    service: 'sns',
    level: 'delete',
    mutating: true,
    description: 'Delete an SNS topic and its subscriptions, by topic ARN.',
    inputSchema: z.object({ arn: z.string().startsWith('arn:') }),
    iamActions: ['sns:DeleteTopic'],
    async prepare(input, ctx) {
      const res = await awsTry(ctx, [
        'sns',
        'get-topic-attributes',
        '--topic-arn',
        input.arn,
      ]);
      if (res.exitCode !== 0 && isNotFound(res))
        throw new ActionError(`Topic ${input.arn} does not exist.`);
      return {
        actionId: 'sns_delete_topic',
        input,
        title: `Delete topic ${input.arn}`,
        destructive: true,
        facts: [],
        steps: [
          write('delete', 'Delete topic', [
            'sns',
            'delete-topic',
            '--topic-arn',
            input.arn,
          ]),
        ],
      };
    },
  },
  {
    id: 'dynamodb_create_table',
    service: 'dynamodb',
    level: 'create',
    mutating: true,
    description: 'Create an on-demand DynamoDB table with one partition key.',
    inputSchema: z.object({
      name: tableName,
      partitionKey: z.string().min(1).max(255),
      keyType: z.enum(['S', 'N']).optional(),
    }),
    iamActions: ['dynamodb:CreateTable'],
    async prepare(input, ctx) {
      const existing = await awsTry(ctx, [
        'dynamodb',
        'describe-table',
        '--table-name',
        input.name,
      ]);
      if (existing.exitCode === 0)
        throw new ActionError(`Table ${input.name} already exists.`);
      const keyType = input.keyType ?? 'S';
      return {
        actionId: 'dynamodb_create_table',
        input,
        title: `Create table ${input.name}`,
        destructive: false,
        facts: [
          `Table ${input.name} does not exist yet`,
          'Billing: on demand (pay per request)',
        ],
        steps: [
          write(
            'create',
            `Create table ${input.name} keyed on ${input.partitionKey} (${keyType})`,
            [
              'dynamodb',
              'create-table',
              '--table-name',
              input.name,
              '--attribute-definitions',
              `AttributeName=${input.partitionKey},AttributeType=${keyType}`,
              '--key-schema',
              `AttributeName=${input.partitionKey},KeyType=HASH`,
              '--billing-mode',
              'PAY_PER_REQUEST',
            ],
          ),
        ],
      };
    },
  },
  {
    id: 'dynamodb_delete_table',
    service: 'dynamodb',
    level: 'delete',
    mutating: true,
    description: 'Delete a DynamoDB table and all its items.',
    inputSchema: z.object({ name: tableName }),
    iamActions: ['dynamodb:DeleteTable'],
    async prepare(input, ctx) {
      await awsRead(
        ctx,
        ['dynamodb', 'describe-table', '--table-name', input.name],
        `Looking up table ${input.name}`,
      );
      return {
        actionId: 'dynamodb_delete_table',
        input,
        title: `Delete table ${input.name}`,
        destructive: true,
        facts: [],
        steps: [
          write('delete', `Delete table ${input.name}`, [
            'dynamodb',
            'delete-table',
            '--table-name',
            input.name,
          ]),
        ],
      };
    },
  },
  {
    id: 'secretsmanager_create_secret',
    service: 'secretsmanager',
    level: 'create',
    mutating: true,
    description:
      'Create a Secrets Manager secret from key/value pairs, stored as JSON. The values go to AWS on stdin and never appear in the plan or the audit log.',
    inputSchema: z.object({
      name: secretName,
      description: z.string().max(2048).optional(),
      values: z.record(envKey, z.string().max(65536)).optional(),
    }),
    iamActions: ['secretsmanager:CreateSecret'],
    async prepare(input, ctx) {
      const existing = await awsTry(ctx, [
        'secretsmanager',
        'describe-secret',
        '--secret-id',
        input.name,
      ]);
      if (existing.exitCode === 0)
        throw new ActionError(`Secret ${input.name} already exists.`);
      const args = ['secretsmanager', 'create-secret', '--name', input.name];
      if (input.description) args.push('--description', input.description);
      const keys = Object.keys(input.values ?? {}).sort();
      if (keys.length) args.push('--secret-string', 'file:///dev/stdin');
      return {
        actionId: 'secretsmanager_create_secret',
        input,
        title: `Create secret ${input.name}`,
        destructive: false,
        facts: [
          `Secret ${input.name} does not exist yet`,
          ...(keys.length ? [`Keys: ${keys.join(', ')}`] : []),
        ],
        steps: [
          write(
            'create',
            `Create secret ${input.name}`,
            args,
            keys.length
              ? {
                  cmd: {
                    bin: 'aws',
                    args,
                    stdin: JSON.stringify(
                      Object.fromEntries(
                        keys.map((k) => [k, input.values?.[k] ?? '']),
                      ),
                    ),
                  },
                }
              : {},
          ),
        ],
      };
    },
  },
  {
    id: 'secretsmanager_delete_secret',
    service: 'secretsmanager',
    level: 'delete',
    mutating: true,
    description:
      'Schedule a secret for deletion after a 7-day recovery window.',
    inputSchema: z.object({ name: secretName }),
    iamActions: ['secretsmanager:DeleteSecret'],
    async prepare(input, ctx) {
      await awsRead(
        ctx,
        ['secretsmanager', 'describe-secret', '--secret-id', input.name],
        `Looking up secret ${input.name}`,
      );
      return {
        actionId: 'secretsmanager_delete_secret',
        input,
        title: `Delete secret ${input.name}`,
        destructive: true,
        facts: ['It can be restored for 7 days'],
        steps: [
          write('delete', `Delete secret ${input.name}`, [
            'secretsmanager',
            'delete-secret',
            '--secret-id',
            input.name,
            '--recovery-window-in-days',
            '7',
          ]),
        ],
      };
    },
  },
  {
    id: 'logs_create_log_group',
    service: 'cloudwatch',
    level: 'create',
    mutating: true,
    description: 'Create a CloudWatch Logs log group.',
    inputSchema: z.object({ name: logGroupName }),
    iamActions: ['logs:CreateLogGroup'],
    async prepare(input, ctx) {
      const out = await awsRead<{ logGroups?: { logGroupName: string }[] }>(
        ctx,
        ['logs', 'describe-log-groups', '--log-group-name-prefix', input.name],
        'Looking up log groups',
      );
      if (out.logGroups?.some((g) => g.logGroupName === input.name))
        throw new ActionError(`Log group ${input.name} already exists.`);
      return {
        actionId: 'logs_create_log_group',
        input,
        title: `Create log group ${input.name}`,
        destructive: false,
        facts: [`Log group ${input.name} does not exist yet`],
        steps: [
          write('create', `Create log group ${input.name}`, [
            'logs',
            'create-log-group',
            '--log-group-name',
            input.name,
          ]),
        ],
      };
    },
  },
  {
    id: 'logs_delete_log_group',
    service: 'cloudwatch',
    level: 'delete',
    mutating: true,
    description: 'Delete a CloudWatch Logs log group and all its log events.',
    inputSchema: z.object({ name: logGroupName }),
    iamActions: ['logs:DeleteLogGroup'],
    async prepare(input, ctx) {
      const out = await awsRead<{ logGroups?: { logGroupName: string }[] }>(
        ctx,
        ['logs', 'describe-log-groups', '--log-group-name-prefix', input.name],
        'Looking up log groups',
      );
      if (!out.logGroups?.some((g) => g.logGroupName === input.name))
        throw new ActionError(`Log group ${input.name} does not exist.`);
      return {
        actionId: 'logs_delete_log_group',
        input,
        title: `Delete log group ${input.name}`,
        destructive: true,
        facts: [],
        steps: [
          write('delete', `Delete log group ${input.name}`, [
            'logs',
            'delete-log-group',
            '--log-group-name',
            input.name,
          ]),
        ],
      };
    },
  },
  {
    id: 'athena_create_work_group',
    service: 'athena',
    level: 'create',
    mutating: true,
    description:
      'Create an Athena workgroup, optionally with an s3:// output location for query results.',
    inputSchema: z.object({
      name: simpleName,
      outputLocation: z.string().startsWith('s3://').optional(),
    }),
    iamActions: ['athena:CreateWorkGroup'],
    async prepare(input, ctx) {
      const existing = await awsTry(ctx, [
        'athena',
        'get-work-group',
        '--work-group',
        input.name,
      ]);
      if (existing.exitCode === 0)
        throw new ActionError(`Workgroup ${input.name} already exists.`);
      const args = ['athena', 'create-work-group', '--name', input.name];
      if (input.outputLocation)
        args.push(
          '--configuration',
          `ResultConfiguration={OutputLocation=${input.outputLocation}}`,
        );
      return {
        actionId: 'athena_create_work_group',
        input,
        title: `Create Athena workgroup ${input.name}`,
        destructive: false,
        facts: [`Workgroup ${input.name} does not exist yet`],
        steps: [write('create', `Create workgroup ${input.name}`, args)],
      };
    },
  },
  {
    id: 'athena_delete_work_group',
    service: 'athena',
    level: 'delete',
    mutating: true,
    description: 'Delete an Athena workgroup and its saved queries.',
    inputSchema: z.object({ name: simpleName }),
    iamActions: ['athena:DeleteWorkGroup'],
    async prepare(input, ctx) {
      if (input.name === 'primary')
        throw new ActionError('The primary workgroup cannot be deleted.');
      await awsRead(
        ctx,
        ['athena', 'get-work-group', '--work-group', input.name],
        `Looking up workgroup ${input.name}`,
      );
      return {
        actionId: 'athena_delete_work_group',
        input,
        title: `Delete Athena workgroup ${input.name}`,
        destructive: true,
        facts: [],
        steps: [
          write('delete', `Delete workgroup ${input.name}`, [
            'athena',
            'delete-work-group',
            '--work-group',
            input.name,
            '--recursive-delete-option',
          ]),
        ],
      };
    },
  },
  {
    id: 'kinesis_create_stream',
    service: 'kinesis',
    level: 'create',
    mutating: true,
    description: 'Create a provisioned Kinesis data stream.',
    inputSchema: z.object({
      name: simpleName,
      shards: z.number().int().min(1).max(10).optional(),
    }),
    iamActions: ['kinesis:CreateStream'],
    async prepare(input, ctx) {
      const existing = await awsTry(ctx, [
        'kinesis',
        'describe-stream-summary',
        '--stream-name',
        input.name,
      ]);
      if (existing.exitCode === 0)
        throw new ActionError(`Stream ${input.name} already exists.`);
      const shards = String(input.shards ?? 1);
      return {
        actionId: 'kinesis_create_stream',
        input,
        title: `Create Kinesis stream ${input.name}`,
        destructive: false,
        facts: [
          `Stream ${input.name} does not exist yet`,
          `${shards} shard(s)`,
        ],
        steps: [
          write('create', `Create stream ${input.name}`, [
            'kinesis',
            'create-stream',
            '--stream-name',
            input.name,
            '--shard-count',
            shards,
          ]),
        ],
      };
    },
  },
  {
    id: 'kinesis_delete_stream',
    service: 'kinesis',
    level: 'delete',
    mutating: true,
    description: 'Delete a Kinesis data stream and its records.',
    inputSchema: z.object({ name: simpleName }),
    iamActions: ['kinesis:DeleteStream'],
    async prepare(input, ctx) {
      await awsRead(
        ctx,
        ['kinesis', 'describe-stream-summary', '--stream-name', input.name],
        `Looking up stream ${input.name}`,
      );
      return {
        actionId: 'kinesis_delete_stream',
        input,
        title: `Delete Kinesis stream ${input.name}`,
        destructive: true,
        facts: [],
        steps: [
          write('delete', `Delete stream ${input.name}`, [
            'kinesis',
            'delete-stream',
            '--stream-name',
            input.name,
          ]),
        ],
      };
    },
  },
  {
    id: 'events_create_event_bus',
    service: 'events',
    level: 'create',
    mutating: true,
    description: 'Create a custom EventBridge event bus.',
    inputSchema: z.object({ name: simpleName }),
    iamActions: ['events:CreateEventBus'],
    async prepare(input, ctx) {
      const existing = await awsTry(ctx, [
        'events',
        'describe-event-bus',
        '--name',
        input.name,
      ]);
      if (existing.exitCode === 0)
        throw new ActionError(`Event bus ${input.name} already exists.`);
      return {
        actionId: 'events_create_event_bus',
        input,
        title: `Create event bus ${input.name}`,
        destructive: false,
        facts: [`Event bus ${input.name} does not exist yet`],
        steps: [
          write('create', `Create event bus ${input.name}`, [
            'events',
            'create-event-bus',
            '--name',
            input.name,
          ]),
        ],
      };
    },
  },
  {
    id: 'events_delete_event_bus',
    service: 'events',
    level: 'delete',
    mutating: true,
    description: 'Delete a custom EventBridge event bus.',
    inputSchema: z.object({ name: simpleName }),
    iamActions: ['events:DeleteEventBus'],
    async prepare(input, ctx) {
      if (input.name === 'default')
        throw new ActionError('The default event bus cannot be deleted.');
      await awsRead(
        ctx,
        ['events', 'describe-event-bus', '--name', input.name],
        `Looking up event bus ${input.name}`,
      );
      return {
        actionId: 'events_delete_event_bus',
        input,
        title: `Delete event bus ${input.name}`,
        destructive: true,
        facts: [],
        steps: [
          write('delete', `Delete event bus ${input.name}`, [
            'events',
            'delete-event-bus',
            '--name',
            input.name,
          ]),
        ],
      };
    },
  },
  {
    id: 'ssm_put_parameter',
    service: 'ssm',
    level: 'create',
    mutating: true,
    description:
      'Create a plain String parameter in SSM Parameter Store (not for secrets: the value appears in the plan).',
    inputSchema: z.object({
      name: parameterName,
      value: z.string().min(1).max(4096),
    }),
    iamActions: ['ssm:PutParameter'],
    async prepare(input, ctx) {
      const existing = await awsTry(ctx, [
        'ssm',
        'get-parameter',
        '--name',
        input.name,
      ]);
      if (existing.exitCode === 0)
        throw new ActionError(`Parameter ${input.name} already exists.`);
      return {
        actionId: 'ssm_put_parameter',
        input,
        title: `Create parameter ${input.name}`,
        destructive: false,
        facts: [`Parameter ${input.name} does not exist yet`],
        steps: [
          write('create', `Create parameter ${input.name}`, [
            'ssm',
            'put-parameter',
            '--name',
            input.name,
            '--type',
            'String',
            '--value',
            input.value,
          ]),
        ],
      };
    },
  },
  {
    id: 'ssm_delete_parameter',
    service: 'ssm',
    level: 'delete',
    mutating: true,
    description: 'Delete an SSM Parameter Store parameter.',
    inputSchema: z.object({ name: parameterName }),
    iamActions: ['ssm:DeleteParameter'],
    async prepare(input, ctx) {
      const out = await awsRead<{ Parameters?: unknown[] }>(
        ctx,
        [
          'ssm',
          'describe-parameters',
          '--parameter-filters',
          `Key=Name,Values=${input.name}`,
        ],
        `Looking up parameter ${input.name}`,
      );
      if (!out.Parameters?.length)
        throw new ActionError(`Parameter ${input.name} does not exist.`);
      return {
        actionId: 'ssm_delete_parameter',
        input,
        title: `Delete parameter ${input.name}`,
        destructive: true,
        facts: [],
        steps: [
          write('delete', `Delete parameter ${input.name}`, [
            'ssm',
            'delete-parameter',
            '--name',
            input.name,
          ]),
        ],
      };
    },
  },
];
