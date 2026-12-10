import { ZapIcon } from 'lucide-react';

import type { ServiceSpec } from './types';

const RUNTIMES = [
  'nodejs22.x',
  'nodejs20.x',
  'python3.13',
  'python3.12',
  'python3.11',
];
const NODE_SAMPLE =
  'export const handler = async (event) => {\n  return { statusCode: 200, body: JSON.stringify({ ok: true }) };\n};\n';

export const lambdaSpec: ServiceSpec = {
  icon: ZapIcon,
  title: 'Lambda functions',
  columns: ['name', 'runtime', 'memory', 'modified'],
  create: [
    {
      actionId: 'lambda_create_function',
      label: 'Create function',
      level: 'create',
      fields: [
        {
          name: 'name',
          label: 'Function name',
          type: 'text',
          placeholder: 'hello-world',
        },
        {
          name: 'runtime',
          label: 'Runtime',
          type: 'select',
          options: RUNTIMES,
          default: 'nodejs22.x',
        },
        {
          name: 'handler',
          label: 'Handler',
          type: 'text',
          default: 'index.handler',
        },
        {
          name: 'filename',
          label: 'File name',
          type: 'text',
          default: 'index.mjs',
        },
        {
          name: 'source',
          label: 'Code',
          type: 'textarea',
          default: NODE_SAMPLE,
        },
        {
          name: 'memory',
          label: 'Memory (MB)',
          type: 'number',
          default: 128,
        },
        {
          name: 'timeout',
          label: 'Timeout (s)',
          type: 'number',
          default: 10,
        },
      ],
      extras: [
        {
          kind: 'role',
          name: 'role',
          label: 'Execution role',
          trustedService: 'lambda.amazonaws.com',
          suggested: [
            'arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole',
            'arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole',
            'arn:aws:iam::aws:policy/AmazonS3ReadOnlyAccess',
            'arn:aws:iam::aws:policy/AmazonS3FullAccess',
            'arn:aws:iam::aws:policy/AmazonDynamoDBFullAccess',
            'arn:aws:iam::aws:policy/AmazonSQSFullAccess',
            'arn:aws:iam::aws:policy/AmazonSNSFullAccess',
          ],
          preselected: [
            'arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole',
          ],
        },
        {
          kind: 'secret',
          name: 'secret',
          label: 'Secret for env vars',
          hint: 'sets SECRET_ARN and lets the role read it',
        },
      ],
      build: ({ filename, source, ...rest }) => ({
        ...rest,
        code: { files: [{ path: filename, content: source }] },
      }),
    },
  ],
  row: [
    {
      actionId: 'lambda_update_code',
      label: 'Update code',
      level: 'edit',
      fields: [
        {
          name: 'filename',
          label: 'File name',
          type: 'text',
          default: 'index.mjs',
        },
        {
          name: 'source',
          label: 'Code',
          type: 'textarea',
          default: NODE_SAMPLE,
        },
      ],
      fromRow: (r) => ({ name: r.name }),
      build: ({ filename, source, ...rest }) => ({
        ...rest,
        code: { files: [{ path: filename, content: source }] },
      }),
    },
    {
      actionId: 'lambda_delete_function',
      label: 'Delete',
      level: 'delete',
      fields: [],
      fromRow: (r) => ({ name: r.name }),
    },
  ],
};
