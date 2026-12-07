import { z } from 'zod';
import { servicesFor } from '../../permissions/catalog.js';
import { type Action, ActionError } from '../types.js';

const KNOWN_SERVICES = new Set([
  ...servicesFor('aws'),
  's3api',
  'ssm',
  'logs',
  'sts',
  'elbv2',
  'elb',
  'autoscaling',
  'cloudformation',
  'kms',
  'acm',
  'efs',
  'eks',
  'elasticache',
  'kinesis',
  'firehose',
  'events',
  'scheduler',
  'stepfunctions',
  'apigatewayv2',
  'cognito-idp',
  'cognito-identity',
  'ses',
  'sesv2',
  'glue',
  'athena',
  'redshift',
  'opensearch',
  'es',
  'batch',
  'codebuild',
  'codepipeline',
  'codecommit',
  'codedeploy',
  'appsync',
  'amplify',
  'lightsail',
  'backup',
  'organizations',
  'cloudtrail',
  'config',
  'guardduty',
  'securityhub',
  'wafv2',
  'shield',
  'sagemaker',
  'bedrock',
  'textract',
  'rekognition',
  'comprehend',
  'translate',
  'polly',
  'transcribe',
  'mq',
  'kafka',
  'docdb',
  'neptune',
  'timestream-write',
  'timestream-query',
  'servicediscovery',
  'application-autoscaling',
  'ce',
  'budgets',
  'pricing',
  'resourcegroupstaggingapi',
  'ram',
  'transfer',
  'storagegateway',
  'fsx',
  'dms',
  'datasync',
  'apprunner',
  'elasticbeanstalk',
  'iot',
  'pipes',
  'xray',
  'ecr-public',
  'globalaccelerator',
  'directconnect',
  'route53domains',
  'acm-pca',
  'memorydb',
  'dax',
  'emr',
  'mwaa',
  'quicksight',
  'connect',
  'pinpoint',
  'chime',
]);

const DESTRUCTIVE =
  /^(delete|terminate|remove|purge|deregister|detach|revoke|disable|rm|rb)\b/;

export function validateRawArgs(args: string[]): void {
  if (!args.length) throw new ActionError('No command given.');
  if (!KNOWN_SERVICES.has(args[0]))
    throw new ActionError(`Unknown or unsupported AWS service "${args[0]}".`);
  if (args[0] === 'configure')
    throw new ActionError('aws configure is not allowed.');
  for (const a of args) {
    if (/^--(profile|endpoint-url|ca-bundle|no-verify-ssl)(=|$)/.test(a)) {
      throw new ActionError(
        `${a.split('=')[0]} is not allowed; the app manages credentials and endpoints.`,
      );
    }
  }
  if (
    args[0] === 'iam' &&
    /^(create-access-key|update-access-key|create-login-profile|update-login-profile)$/.test(
      args[1] ?? '',
    )
  ) {
    throw new ActionError(
      'Creating or changing IAM credentials from chat is not allowed.',
    );
  }
}

export const fallbackAction: Action<{ args: string[]; reason: string }> = {
  id: 'run_aws_command',
  service: 'iam',
  level: 'view',
  mutating: true,
  alwaysAvailable: true,
  provider: 'aws',
  description:
    'Fallback: run any AWS CLI command not covered by a built-in tool. args excludes the leading "aws" (e.g. ["dynamodb","list-tables"]). Always needs user approval. Prefer built-in tools.',
  inputSchema: z.object({
    args: z.array(z.string()).min(1).max(60),
    reason: z
      .string()
      .min(1)
      .describe('one sentence on why this command is needed'),
  }),
  iamActions: [],
  async prepare(input) {
    validateRawArgs(input.args);
    const destructive = input.args.slice(1).some((a) => DESTRUCTIVE.test(a));
    return {
      actionId: 'run_aws_command',
      input,
      title: 'Raw AWS command (not a built-in action)',
      destructive,
      warning: `Not a built-in action. ${input.reason}`,
      facts: [],
      steps: [
        {
          id: 'raw',
          kind: 'write',
          summary: input.reason,
          cmd: { bin: 'aws', args: input.args, timeoutMs: 120_000 },
        },
      ],
    };
  },
};
