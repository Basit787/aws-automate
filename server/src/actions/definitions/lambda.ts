import { mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { zipSync, strToU8 } from 'fflate';
import { z } from 'zod';
import {
  awsRead,
  awsTry,
  isNotFound,
  shortHash,
  write,
} from '../lib/helpers.js';
import {
  type Action,
  ActionError,
  type ActionCtx,
  type Step,
} from '../types.js';

import { secretGrant, secretName } from './data-services.js';
import { roleChoice, roleSteps } from './iam.js';

const name = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,64}$/, 'letters, digits, _ - only');
const RUNTIMES = [
  'nodejs22.x',
  'nodejs20.x',
  'python3.13',
  'python3.12',
  'python3.11',
] as const;
const ROLE_NAME = 'aa-lambda-basic';
const TRUST = JSON.stringify({
  Version: '2012-10-17',
  Statement: [
    {
      Effect: 'Allow',
      Principal: { Service: 'lambda.amazonaws.com' },
      Action: 'sts:AssumeRole',
    },
  ],
});

export const codeSchema = z.union([
  z.object({
    files: z
      .array(
        z.object({
          path: z
            .string()
            .regex(/^[\w./-]+$/)
            .refine((p) => !p.includes('..')),
          content: z.string(),
        }),
      )
      .min(1),
  }),
  z.object({ zipBase64: z.string().min(1) }),
]);
export type CodeInput = z.infer<typeof codeSchema>;

export function buildZip(code: CodeInput): Uint8Array {
  if ('zipBase64' in code)
    return new Uint8Array(Buffer.from(code.zipBase64, 'base64'));
  const entries: Record<string, Uint8Array> = {};
  // fixed mtime so the same files give the same bytes (and the same path)
  for (const f of code.files) entries[f.path] = strToU8(f.content);
  return zipSync(entries, { mtime: new Date('2020-01-01T00:00:00Z') });
}

/** Writes the zip to a content-addressed temp path so re-prepare yields the same command. */
async function stageZip(
  code: CodeInput,
): Promise<{ file: string; cleanup: () => Promise<void> }> {
  const bytes = buildZip(code);
  const dir = path.join(tmpdir(), 'aa-lambda');
  await mkdir(dir, { recursive: true });
  const file = path.join(
    dir,
    `${shortHash(Buffer.from(bytes).toString('base64'))}.zip`,
  );
  await writeFile(file, bytes);
  return { file, cleanup: () => rm(file, { force: true }) };
}

async function functionExists(ctx: ActionCtx, fn: string): Promise<boolean> {
  const res = await awsTry(ctx, [
    'lambda',
    'get-function',
    '--function-name',
    fn,
  ]);
  if (res.exitCode === 0) return true;
  if (isNotFound(res)) return false;
  throw new ActionError(`Checking function ${fn} failed: ${res.stderr.trim()}`);
}

export const lambdaActions: Action[] = [
  {
    id: 'lambda_list_functions',
    service: 'lambda',
    level: 'view',
    mutating: false,
    listing: true,
    description: 'List Lambda functions in the current region.',
    inputSchema: z.object({}),
    iamActions: ['lambda:ListFunctions'],
    async read(_input, ctx) {
      const out = await awsRead<{
        Functions?: {
          FunctionName: string;
          Runtime: string;
          MemorySize: number;
          LastModified: string;
        }[];
      }>(ctx, ['lambda', 'list-functions']);
      return (out.Functions ?? []).map((f) => ({
        name: f.FunctionName,
        runtime: f.Runtime,
        memory: f.MemorySize,
        modified: f.LastModified,
      }));
    },
  },
  {
    id: 'lambda_create_function',
    service: 'lambda',
    level: 'create',
    mutating: true,
    description:
      'Create a Lambda function. Code is given as files (path + content) or a base64 zip. Creates a basic execution role if no roleArn is given.',
    inputSchema: z.object({
      name,
      runtime: z.enum(RUNTIMES),
      handler: z
        .string()
        .min(1)
        .describe('e.g. index.handler or app.lambda_handler'),
      code: codeSchema,
      roleArn: z.string().startsWith('arn:aws:iam::').optional(),
      role: roleChoice.optional(),
      secret: secretName.optional(),
      memory: z.number().int().min(128).max(10240).default(128),
      timeout: z.number().int().min(1).max(900).default(10),
    }),
    iamActions: [
      'lambda:CreateFunction',
      'iam:PassRole',
      'iam:GetRole',
      'iam:CreateRole',
      'iam:AttachRolePolicy',
    ],
    async prepare(input, ctx) {
      if (await functionExists(ctx, input.name))
        throw new ActionError(`Function ${input.name} already exists.`);
      const facts: string[] = [];
      const steps: Step[] = [];
      let roleRef = input.roleArn;
      let roleName = input.roleArn?.split('/').pop() ?? ROLE_NAME;
      if (!roleRef && input.role) {
        const role = await roleSteps(ctx, input.role, 'lambda.amazonaws.com');
        steps.push(...role.steps);
        facts.push(...role.facts);
        roleRef = role.arn;
        roleName = input.role.name;
      }
      if (!roleRef) {
        const role = await awsTry(ctx, [
          'iam',
          'get-role',
          '--role-name',
          ROLE_NAME,
        ]);
        if (role.exitCode === 0) {
          roleRef = (role.json as { Role: { Arn: string } }).Role.Arn;
          facts.push(`Using existing role ${ROLE_NAME}`);
        } else if (isNotFound(role)) {
          facts.push(`Role ${ROLE_NAME} does not exist; it will be created`);
          steps.push(
            write(
              'role-create',
              `Create IAM role ${ROLE_NAME}`,
              [
                'iam',
                'create-role',
                '--role-name',
                ROLE_NAME,
                '--assume-role-policy-document',
                TRUST,
              ],
              {
                capture: { arn: 'Role.Arn' },
              },
            ),
            write('role-attach', 'Attach AWSLambdaBasicExecutionRole', [
              'iam',
              'attach-role-policy',
              '--role-name',
              ROLE_NAME,
              '--policy-arn',
              'arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole',
            ]),
          );
          roleRef = '{{role-create.arn}}';
        } else {
          throw new ActionError(
            `Checking role ${ROLE_NAME} failed: ${role.stderr.trim()}`,
          );
        }
      }
      const env: string[] = [];
      if (input.secret) {
        const grant = await secretGrant(ctx, input.secret, roleName);
        steps.push(grant.step);
        facts.push(
          `SECRET_ARN points at ${input.secret}; the role may read it`,
        );
        env.push(
          '--environment',
          JSON.stringify({ Variables: { SECRET_ARN: grant.arn } }),
        );
      }
      const zip = await stageZip(input.code);
      steps.push(
        write(
          'create',
          `Create function ${input.name}`,
          [
            'lambda',
            'create-function',
            '--function-name',
            input.name,
            '--runtime',
            input.runtime,
            '--handler',
            input.handler,
            '--role',
            roleRef,
            '--memory-size',
            String(input.memory),
            '--timeout',
            String(input.timeout),
            '--zip-file',
            `fileb://${zip.file}`,
            ...env,
          ],
          // a new IAM role takes a few seconds before Lambda can assume it
          { retry: steps.length ? { times: 6, delayMs: 5000 } : undefined },
        ),
      );
      return {
        actionId: 'lambda_create_function',
        input,
        title: `Create Lambda function ${input.name} (${input.runtime})`,
        destructive: false,
        facts,
        steps,
        cleanup: zip.cleanup,
      };
    },
  },
  {
    id: 'lambda_update_code',
    service: 'lambda',
    level: 'edit',
    mutating: true,
    description: 'Replace the code of an existing Lambda function.',
    inputSchema: z.object({ name, code: codeSchema }),
    iamActions: ['lambda:UpdateFunctionCode'],
    async prepare(input, ctx) {
      if (!(await functionExists(ctx, input.name)))
        throw new ActionError(`Function ${input.name} does not exist.`);
      const zip = await stageZip(input.code);
      return {
        actionId: 'lambda_update_code',
        input,
        title: `Update code of ${input.name}`,
        destructive: false,
        facts: [],
        steps: [
          write('update', 'Upload new code', [
            'lambda',
            'update-function-code',
            '--function-name',
            input.name,
            '--zip-file',
            `fileb://${zip.file}`,
          ]),
        ],
        cleanup: zip.cleanup,
      };
    },
  },
  {
    id: 'lambda_update_env',
    service: 'lambda',
    level: 'edit',
    mutating: true,
    description: 'Replace the environment variables of a Lambda function.',
    inputSchema: z.object({
      name,
      env: z
        .array(
          z.object({
            name: z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/),
            value: z.string(),
          }),
        )
        .max(100),
    }),
    iamActions: ['lambda:UpdateFunctionConfiguration'],
    async prepare(input, ctx) {
      if (!(await functionExists(ctx, input.name)))
        throw new ActionError(`Function ${input.name} does not exist.`);
      return {
        actionId: 'lambda_update_env',
        input,
        title: `Set ${input.env.length} environment variable(s) on ${input.name}`,
        destructive: false,
        facts: [],
        steps: [
          write('env', 'Update environment', [
            'lambda',
            'update-function-configuration',
            '--function-name',
            input.name,
            '--environment',
            JSON.stringify({
              Variables: Object.fromEntries(
                input.env.map((e: { name: string; value: string }) => [
                  e.name,
                  e.value,
                ]),
              ),
            }),
          ]),
        ],
      };
    },
  },
  {
    id: 'lambda_delete_function',
    service: 'lambda',
    level: 'delete',
    mutating: true,
    description: 'Delete a Lambda function.',
    inputSchema: z.object({ name }),
    iamActions: ['lambda:DeleteFunction'],
    async prepare(input, ctx) {
      if (!(await functionExists(ctx, input.name)))
        throw new ActionError(`Function ${input.name} does not exist.`);
      return {
        actionId: 'lambda_delete_function',
        input,
        title: `Delete function ${input.name}`,
        destructive: true,
        facts: [],
        steps: [
          write('delete', `Delete ${input.name}`, [
            'lambda',
            'delete-function',
            '--function-name',
            input.name,
          ]),
        ],
      };
    },
  },
];
