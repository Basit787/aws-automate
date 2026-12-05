import type { Row } from '../specs/types';

export type CommandSuggestion = {
  label: string;
  command: string;
};

export type ResourceCommands = {
  view: string;
  suggestions: CommandSuggestion[];
  localExtras: CommandSuggestion[];
};

export type CommandContext = {
  region: string;
  endpointUrl: string | null;
};

const q = (value: unknown): string => {
  const text = String(value ?? '');
  return /^[\w@%+=:,./-]+$/.test(text)
    ? text
    : `'${text.replace(/'/g, `'\\''`)}'`;
};

export const resourceCommands = (
  service: string,
  row: Row,
): ResourceCommands => {
  if (service === 's3') {
    const b = q(row.name);
    return {
      view: `s3api get-bucket-location --bucket ${b}`,
      suggestions: [
        {
          label: 'List objects',
          command: `s3 ls s3://${row.name} --recursive --human-readable`,
        },
        {
          label: 'Versioning',
          command: `s3api get-bucket-versioning --bucket ${b}`,
        },
        {
          label: 'Public access',
          command: `s3api get-public-access-block --bucket ${b}`,
        },
        {
          label: 'Upload a file',
          command: `s3 cp ./file.txt s3://${row.name}/file.txt`,
        },
      ],
      localExtras: [],
    };
  }
  if (service === 'ec2') {
    const id = q(row.id);
    const extras: CommandSuggestion[] = [
      { label: 'SSM shell', command: `aws ssm start-session --target ${id}` },
    ];
    if (row.publicIp) {
      extras.unshift({
        label: 'SSH',
        command: `ssh -i ~/.ssh/<your-key>.pem ec2-user@${row.publicIp}`,
      });
    }
    return {
      view: `ec2 describe-instances --instance-ids ${id}`,
      suggestions: [
        {
          label: 'Status',
          command: `ec2 describe-instance-status --instance-ids ${id}`,
        },
        {
          label: 'Console output',
          command: `ec2 get-console-output --instance-id ${id} --latest`,
        },
        {
          label: 'Security groups',
          command: `ec2 describe-instances --instance-ids ${id} --query 'Reservations[].Instances[].SecurityGroups'`,
        },
        { label: 'Stop', command: `ec2 stop-instances --instance-ids ${id}` },
      ],
      localExtras: extras,
    };
  }
  if (service === 'lambda') {
    const n = q(row.name);
    return {
      view: `lambda get-function-configuration --function-name ${n}`,
      suggestions: [
        {
          label: 'Invoke',
          command: `lambda invoke --function-name ${n} --payload '{}' --cli-binary-format raw-in-base64-out /dev/stdout`,
        },
        {
          label: 'Recent logs',
          command: `logs tail /aws/lambda/${row.name} --since 1h`,
        },
        {
          label: 'Code location',
          command: `lambda get-function --function-name ${n} --query Code`,
        },
      ],
      localExtras: [],
    };
  }
  if (service === 'ecs') {
    const c = q(row.cluster);
    if (!row.service) {
      return {
        view: `ecs describe-clusters --clusters ${c}`,
        suggestions: [
          { label: 'Services', command: `ecs list-services --cluster ${c}` },
        ],
        localExtras: [],
      };
    }
    const s = q(row.service);
    return {
      view: `ecs describe-services --cluster ${c} --services ${s}`,
      suggestions: [
        {
          label: 'Running tasks',
          command: `ecs list-tasks --cluster ${c} --service-name ${s}`,
        },
        {
          label: 'Events',
          command: `ecs describe-services --cluster ${c} --services ${s} --query 'services[0].events[:10]'`,
        },
        { label: 'Logs', command: `logs tail /ecs/${row.service} --since 1h` },
        {
          label: 'Redeploy',
          command: `ecs update-service --cluster ${c} --service ${s} --force-new-deployment`,
        },
      ],
      localExtras: [
        {
          label: 'Exec into a task',
          command: `aws ecs execute-command --cluster ${c} --task <task-id> --interactive --command /bin/sh`,
        },
      ],
    };
  }
  if (service === 'ecr') {
    const n = q(row.name);
    return {
      view: `ecr describe-repositories --repository-names ${n}`,
      suggestions: [
        {
          label: 'Images',
          command: `ecr describe-images --repository-name ${n}`,
        },
        {
          label: 'Delete repo',
          command: `ecr delete-repository --repository-name ${n} --force`,
        },
      ],
      localExtras: [
        {
          label: 'Docker login',
          command:
            'aws ecr get-login-password | docker login --username AWS --password-stdin <registry>',
        },
      ],
    };
  }
  if (service === 'rds') {
    const id = q(row.id);
    return {
      view: `rds describe-db-instances --db-instance-identifier ${id}`,
      suggestions: [
        {
          label: 'Snapshots',
          command: `rds describe-db-snapshots --db-instance-identifier ${id}`,
        },
        {
          label: 'Reboot',
          command: `rds reboot-db-instance --db-instance-identifier ${id}`,
        },
        {
          label: 'Stop',
          command: `rds stop-db-instance --db-instance-identifier ${id}`,
        },
      ],
      localExtras: row.endpoint
        ? [
            {
              label: 'Connect (psql)',
              command: `psql -h ${row.endpoint} -U <user> -d <database>`,
            },
          ]
        : [],
    };
  }
  if (service === 'dynamodb') {
    const n = q(row.name);
    return {
      view: `dynamodb describe-table --table-name ${n}`,
      suggestions: [
        {
          label: 'First 25 items',
          command: `dynamodb scan --table-name ${n} --max-items 25`,
        },
        {
          label: 'Put item',
          command: `dynamodb put-item --table-name ${n} --item '{"id": {"S": "1"}}'`,
        },
      ],
      localExtras: [],
    };
  }
  if (service === 'cloudfront') {
    const id = q(row.id);
    return {
      view: `cloudfront get-distribution --id ${id}`,
      suggestions: [
        {
          label: 'Invalidate all',
          command: `cloudfront create-invalidation --distribution-id ${id} --paths '/*'`,
        },
      ],
      localExtras: [],
    };
  }
  if (service === 'iam' && (row.kind === 'role' || row.kind === 'group')) {
    const n = q(row.name);
    return {
      view: `iam get-${row.kind} --${row.kind}-name ${n}`,
      suggestions: [
        {
          label: 'Attached policies',
          command: `iam list-attached-${row.kind}-policies --${row.kind}-name ${n}`,
        },
      ],
      localExtras: [],
    };
  }
  if (service === 'iam') {
    const n = q(row.name);
    return {
      view: `iam get-user --user-name ${n}`,
      suggestions: [
        {
          label: 'Attached policies',
          command: `iam list-attached-user-policies --user-name ${n}`,
        },
        {
          label: 'Groups',
          command: `iam list-groups-for-user --user-name ${n}`,
        },
        {
          label: 'Access keys (ids only)',
          command: `iam list-access-keys --user-name ${n}`,
        },
      ],
      localExtras: [],
    };
  }
  if (service === 'sns') {
    const arn = q(row.arn);
    return {
      view: `sns get-topic-attributes --topic-arn ${arn}`,
      suggestions: [
        {
          label: 'Subscriptions',
          command: `sns list-subscriptions-by-topic --topic-arn ${arn}`,
        },
        {
          label: 'Publish',
          command: `sns publish --topic-arn ${arn} --message 'hello'`,
        },
      ],
      localExtras: [],
    };
  }
  if (service === 'sqs') {
    const url = q(row.url);
    return {
      view: `sqs get-queue-attributes --queue-url ${url} --attribute-names All`,
      suggestions: [
        {
          label: 'Send message',
          command: `sqs send-message --queue-url ${url} --message-body 'hello'`,
        },
        {
          label: 'Receive (peek)',
          command: `sqs receive-message --queue-url ${url} --visibility-timeout 0`,
        },
      ],
      localExtras: [],
    };
  }
  if (service === 'cloudwatch') {
    const n = q(row.name);
    return {
      view: `logs describe-log-groups --log-group-name-prefix ${n}`,
      suggestions: [
        { label: 'Tail last hour', command: `logs tail ${n} --since 1h` },
        {
          label: 'Streams',
          command: `logs describe-log-streams --log-group-name ${n} --order-by LastEventTime --descending --max-items 10`,
        },
      ],
      localExtras: [
        { label: 'Follow live', command: `aws logs tail ${n} --follow` },
      ],
    };
  }
  if (service === 'route53') {
    const id = q(row.id);
    return {
      view: `route53 get-hosted-zone --id ${id}`,
      suggestions: [
        {
          label: 'Records',
          command: `route53 list-resource-record-sets --hosted-zone-id ${id}`,
        },
      ],
      localExtras: [],
    };
  }
  if (service === 'apigateway') {
    const id = q(row.id);
    return {
      view: `apigateway get-rest-api --rest-api-id ${id}`,
      suggestions: [
        {
          label: 'Resources',
          command: `apigateway get-resources --rest-api-id ${id}`,
        },
        {
          label: 'Stages',
          command: `apigateway get-stages --rest-api-id ${id}`,
        },
      ],
      localExtras: [],
    };
  }
  if (service === 'secretsmanager') {
    const n = q(row.name);
    return {
      view: `secretsmanager describe-secret --secret-id ${n}`,
      suggestions: [
        {
          label: 'Versions',
          command: `secretsmanager list-secret-version-ids --secret-id ${n}`,
        },
      ],
      localExtras: [
        {
          label: 'Read value (on your machine)',
          command: `aws secretsmanager get-secret-value --secret-id ${n}`,
        },
      ],
    };
  }
  return { view: 'sts get-caller-identity', suggestions: [], localExtras: [] };
};

export const serviceCommands: Record<string, CommandSuggestion[]> = {
  s3: [{ label: 'Create bucket', command: 's3 mb s3://my-new-bucket' }],
  ec2: [{ label: 'Key pairs', command: 'ec2 describe-key-pairs' }],
  lambda: [{ label: 'Account limits', command: 'lambda get-account-settings' }],
  ecs: [{ label: 'Clusters', command: 'ecs list-clusters' }],
  ecr: [
    {
      label: 'Create repo',
      command: 'ecr create-repository --repository-name my-app',
    },
  ],
  rds: [
    {
      label: 'Engine versions',
      command:
        'rds describe-db-engine-versions --engine postgres --max-items 5',
    },
  ],
  dynamodb: [
    {
      label: 'Create table',
      command:
        'dynamodb create-table --table-name my-table --attribute-definitions AttributeName=id,AttributeType=S --key-schema AttributeName=id,KeyType=HASH --billing-mode PAY_PER_REQUEST',
    },
  ],
  cloudfront: [
    {
      label: 'Origin access controls',
      command: 'cloudfront list-origin-access-controls',
    },
  ],
  iam: [{ label: 'Roles', command: 'iam list-roles --max-items 50' }],
  sns: [{ label: 'Create topic', command: 'sns create-topic --name my-topic' }],
  sqs: [
    {
      label: 'Create queue',
      command: 'sqs create-queue --queue-name my-queue',
    },
  ],
  cloudwatch: [{ label: 'Alarms', command: 'cloudwatch describe-alarms' }],
  route53: [{ label: 'Health checks', command: 'route53 list-health-checks' }],
  apigateway: [{ label: 'HTTP APIs', command: 'apigatewayv2 get-apis' }],
  secretsmanager: [
    {
      label: 'Create secret',
      command:
        "secretsmanager create-secret --name my-secret --secret-string 'value'",
    },
  ],
};

export const toLocalCommand = (
  command: string,
  ctx: CommandContext,
): string => {
  const endpoint = ctx.endpointUrl
    ? ` --endpoint-url ${ctx.endpointUrl.replace('host.docker.internal', 'localhost')}`
    : '';
  return `aws ${command} --region ${ctx.region}${endpoint}`;
};
