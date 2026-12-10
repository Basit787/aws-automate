import { existsSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { awsRead, awsTry, write } from '../lib/helpers.js';
import { iamName } from './iam.js';
import {
  type Action,
  type ActionCtx,
  ActionError,
  type Step,
} from '../types.js';

/** files the dashboard uploaded for s3_upload_object, named by their sha256 */
export const UPLOAD_DIR = path.join(tmpdir(), 'aa-uploads');

const bucket = z
  .string()
  .regex(
    /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/,
    'bucket names are 3-63 chars: lowercase letters, digits, dots, hyphens',
  );

async function countObjects(ctx: ActionCtx, b: string): Promise<number> {
  const out = await awsRead<{ Contents?: unknown[] }>(
    ctx,
    ['s3api', 'list-objects-v2', '--bucket', b, '--max-items', '1000'],
    `Listing objects in ${b}`,
  );
  return out.Contents?.length ?? 0;
}

export const s3Actions: Action[] = [
  {
    id: 's3_list_buckets',
    service: 's3',
    level: 'view',
    mutating: false,
    listing: true,
    description: 'List all S3 buckets in the account.',
    inputSchema: z.object({}),
    iamActions: ['s3:ListAllMyBuckets'],
    async read(_input, ctx) {
      const out = await awsRead<{
        Buckets?: { Name: string; CreationDate: string }[];
      }>(ctx, ['s3api', 'list-buckets']);
      return (out.Buckets ?? []).map((b) => ({
        name: b.Name,
        created: b.CreationDate,
      }));
    },
  },
  {
    id: 's3_list_objects',
    service: 's3',
    level: 'view',
    mutating: false,
    description:
      'List up to 200 objects in an S3 bucket, optionally under a prefix.',
    inputSchema: z.object({ bucket, prefix: z.string().optional() }),
    iamActions: ['s3:ListBucket'],
    async read(input, ctx) {
      const args = [
        's3api',
        'list-objects-v2',
        '--bucket',
        input.bucket,
        '--max-items',
        '200',
      ];
      if (input.prefix) args.push('--prefix', input.prefix);
      const out = await awsRead<{
        Contents?: { Key: string; Size: number; LastModified: string }[];
      }>(ctx, args);
      return (out.Contents ?? []).map((o) => ({
        key: o.Key,
        size: o.Size,
        modified: o.LastModified,
      }));
    },
  },
  {
    id: 's3_create_bucket',
    service: 's3',
    level: 'create',
    mutating: true,
    description:
      'Create a private S3 bucket with all public access blocked, optionally letting one IAM role read or read-write it through a bucket policy.',
    inputSchema: z.object({
      bucket,
      region: z.string().optional(),
      grant: z
        .object({ role: iamName, access: z.enum(['read', 'read-write']) })
        .optional(),
    }),
    iamActions: ['s3:CreateBucket', 's3:PutBucketPublicAccessBlock'],
    async prepare(input, ctx) {
      const region = input.region ?? ctx.region;
      const head = await awsTry(ctx, [
        's3api',
        'head-bucket',
        '--bucket',
        input.bucket,
      ]);
      if (head.exitCode === 0)
        throw new ActionError(
          `Bucket ${input.bucket} already exists in your account.`,
        );
      if (/403|Forbidden/i.test(head.stderr))
        throw new ActionError(
          `Bucket name ${input.bucket} is taken by another AWS account.`,
        );
      let grant: { role: string; access: string; policy: string } | undefined;
      if (input.grant) {
        const role = await awsRead<{ Role: { Arn: string } }>(
          ctx,
          ['iam', 'get-role', '--role-name', input.grant.role],
          `Looking up role ${input.grant.role}`,
        );
        const principal = { AWS: role.Role.Arn };
        grant = {
          ...input.grant,
          policy: JSON.stringify({
            Version: '2012-10-17',
            Statement: [
              {
                Effect: 'Allow',
                Principal: principal,
                Action: 's3:ListBucket',
                Resource: `arn:aws:s3:::${input.bucket}`,
              },
              {
                Effect: 'Allow',
                Principal: principal,
                Action:
                  input.grant.access === 'read'
                    ? ['s3:GetObject']
                    : ['s3:GetObject', 's3:PutObject', 's3:DeleteObject'],
                Resource: `arn:aws:s3:::${input.bucket}/*`,
              },
            ],
          }),
        };
      }
      const create = [
        's3api',
        'create-bucket',
        '--bucket',
        input.bucket,
        '--region',
        region,
      ];
      if (region !== 'us-east-1')
        create.push(
          '--create-bucket-configuration',
          `LocationConstraint=${region}`,
        );
      return {
        actionId: 's3_create_bucket',
        input,
        title: `Create private bucket ${input.bucket} in ${region}`,
        destructive: false,
        facts: [
          `Bucket name ${input.bucket} is available`,
          ...(grant ? [`Role ${grant.role} gets ${grant.access} access`] : []),
        ],
        steps: [
          write('create', `Create bucket ${input.bucket}`, create),
          write('block-public', 'Block all public access', [
            's3api',
            'put-public-access-block',
            '--bucket',
            input.bucket,
            '--public-access-block-configuration',
            'BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true',
          ]),
          ...(grant
            ? [
                write(
                  'bucket-policy',
                  `Let role ${grant.role} ${grant.access === 'read' ? 'read' : 'read and write'} the bucket`,
                  [
                    's3api',
                    'put-bucket-policy',
                    '--bucket',
                    input.bucket,
                    '--policy',
                    grant.policy,
                  ],
                ),
              ]
            : []),
        ],
      };
    },
  },
  {
    id: 's3_set_versioning',
    service: 's3',
    level: 'edit',
    mutating: true,
    description: 'Turn versioning on or off (suspend) for a bucket.',
    inputSchema: z.object({ bucket, enabled: z.boolean() }),
    iamActions: ['s3:PutBucketVersioning'],
    async prepare(input) {
      const status = input.enabled ? 'Enabled' : 'Suspended';
      return {
        actionId: 's3_set_versioning',
        input,
        title: `${input.enabled ? 'Enable' : 'Suspend'} versioning on ${input.bucket}`,
        destructive: false,
        facts: [],
        steps: [
          write('versioning', `Set versioning to ${status}`, [
            's3api',
            'put-bucket-versioning',
            '--bucket',
            input.bucket,
            '--versioning-configuration',
            `Status=${status}`,
          ]),
        ],
      };
    },
  },
  {
    id: 's3_empty_bucket',
    service: 's3',
    level: 'delete',
    mutating: true,
    description:
      'Delete every object in a bucket (current versions). Needed before deleting the bucket.',
    inputSchema: z.object({ bucket }),
    iamActions: ['s3:ListBucket', 's3:DeleteObject'],
    async prepare(input, ctx) {
      const n = await countObjects(ctx, input.bucket);
      if (n === 0)
        throw new ActionError(`Bucket ${input.bucket} is already empty.`);
      return {
        actionId: 's3_empty_bucket',
        input,
        title: `Delete all objects in ${input.bucket}`,
        destructive: true,
        facts: [`${n >= 1000 ? '1000+' : n} object(s) found`],
        steps: [
          {
            id: 'empty',
            kind: 'write',
            summary: `Delete all objects in ${input.bucket}`,
            cmd: {
              bin: 'aws',
              args: ['s3', 'rm', `s3://${input.bucket}`, '--recursive'],
              raw: true,
              timeoutMs: 600_000,
            },
          },
        ],
      };
    },
  },
  {
    id: 's3_delete_bucket',
    service: 's3',
    level: 'delete',
    mutating: true,
    description: 'Delete an empty S3 bucket.',
    inputSchema: z.object({ bucket }),
    iamActions: ['s3:DeleteBucket'],
    async prepare(input, ctx) {
      const n = await countObjects(ctx, input.bucket);
      if (n > 0)
        throw new ActionError(
          `Bucket ${input.bucket} is not empty; run s3_empty_bucket first.`,
        );
      return {
        actionId: 's3_delete_bucket',
        input,
        title: `Delete bucket ${input.bucket}`,
        destructive: true,
        facts: ['Bucket is empty'],
        steps: [
          write('delete', `Delete bucket ${input.bucket}`, [
            's3api',
            'delete-bucket',
            '--bucket',
            input.bucket,
          ]),
        ],
      };
    },
  },
  {
    id: 's3_upload_object',
    service: 's3',
    level: 'create',
    mutating: true,
    description:
      'Put an object into a bucket: a folder when key ends with /, a text file from content, or a file the user uploaded in the dashboard (uploadId).',
    inputSchema: z.object({
      bucket,
      key: z
        .string()
        .min(1)
        .max(1024)
        .refine((k) => !k.startsWith('/'), 'keys must not start with /'),
      content: z.string().max(1_000_000).optional(),
      uploadId: z
        .string()
        .regex(/^[a-f0-9]{64}$/)
        .optional(),
    }),
    iamActions: ['s3:PutObject'],
    async prepare(input, ctx) {
      const file = input.uploadId
        ? path.join(UPLOAD_DIR, input.uploadId)
        : undefined;
      if (file && !existsSync(file))
        throw new ActionError(
          'The uploaded file is no longer on the server. Upload it again.',
        );
      const folder = input.key.endsWith('/');
      if (folder && (file || input.content !== undefined))
        throw new ActionError(
          'A folder key (ending in /) cannot have content.',
        );
      const existing = await awsTry(ctx, [
        's3api',
        'head-object',
        '--bucket',
        input.bucket,
        '--key',
        input.key,
      ]);
      const args = [
        's3api',
        'put-object',
        '--bucket',
        input.bucket,
        '--key',
        input.key,
      ];
      const facts: string[] = [];
      let step: Step;
      if (file) {
        facts.push(`${statSync(file).size} bytes`);
        step = write(
          'upload',
          `Upload ${input.key}`,
          [...args, '--body', file],
          {
            cmd: {
              bin: 'aws',
              args: [...args, '--body', file],
              timeoutMs: 600_000,
            },
          },
        );
      } else if (input.content !== undefined) {
        facts.push(`${Buffer.byteLength(input.content)} bytes of text`);
        // the text goes on stdin so it never lands in the audit log's command line
        step = write(
          'upload',
          `Write ${input.key}`,
          [...args, '--body', '/dev/stdin'],
          {
            cmd: {
              bin: 'aws',
              args: [...args, '--body', '/dev/stdin'],
              stdin: input.content,
            },
          },
        );
      } else {
        step = write(
          'upload',
          folder ? `Create folder ${input.key}` : `Create empty ${input.key}`,
          args,
        );
      }
      return {
        actionId: 's3_upload_object',
        input,
        title: `${folder ? 'Create folder' : 'Upload'} s3://${input.bucket}/${input.key}`,
        destructive: existing.exitCode === 0,
        warning:
          existing.exitCode === 0
            ? `${input.key} already exists and will be replaced.`
            : undefined,
        facts,
        steps: [step],
        cleanup: file ? async () => rmSync(file, { force: true }) : undefined,
      };
    },
  },
  {
    id: 's3_upload_files',
    service: 's3',
    level: 'create',
    mutating: true,
    description:
      'Put several files the user uploaded in the dashboard (uploadId each) into a bucket under a prefix, keeping their relative paths, e.g. a whole folder.',
    inputSchema: z.object({
      bucket,
      prefix: z
        .string()
        .max(1024)
        .refine((p) => !p.startsWith('/'), 'prefixes must not start with /'),
      files: z
        .array(
          z.object({
            path: z
              .string()
              .min(1)
              .max(1024)
              .refine(
                (p) => !p.startsWith('/') && !p.split('/').includes('..'),
                'paths must be relative',
              ),
            uploadId: z.string().regex(/^[a-f0-9]{64}$/),
          }),
        )
        .min(1)
        .max(500),
    }),
    iamActions: ['s3:PutObject'],
    async prepare(input, ctx) {
      const files = [...input.files].sort((a, b) =>
        a.path.localeCompare(b.path),
      );
      const missing = files.find(
        (f) => !existsSync(path.join(UPLOAD_DIR, f.uploadId)),
      );
      if (missing)
        throw new ActionError(
          `${missing.path} is no longer on the server. Upload it again.`,
        );
      // one listing instead of a head-object per file
      const listed = await awsRead<{ Contents?: { Key: string }[] }>(
        ctx,
        [
          's3api',
          'list-objects-v2',
          '--bucket',
          input.bucket,
          ...(input.prefix ? ['--prefix', input.prefix] : []),
        ],
        `Listing objects in ${input.bucket}`,
      );
      const existing = new Set((listed.Contents ?? []).map((o) => o.Key));
      const replaced = files.filter((f) =>
        existing.has(`${input.prefix}${f.path}`),
      );
      const bytes = files.reduce(
        (n, f) => n + statSync(path.join(UPLOAD_DIR, f.uploadId)).size,
        0,
      );
      return {
        actionId: 's3_upload_files',
        input,
        title: `Upload ${files.length} file${files.length === 1 ? '' : 's'} to s3://${input.bucket}/${input.prefix}`,
        destructive: replaced.length > 0,
        warning: replaced.length
          ? `${replaced.length} existing file${replaced.length === 1 ? '' : 's'} will be replaced: ${replaced
              .slice(0, 5)
              .map((f) => f.path)
              .join(', ')}${replaced.length > 5 ? ', …' : ''}`
          : undefined,
        facts: [`${files.length} files, ${bytes} bytes`],
        steps: files.map((f, i) => {
          const key = `${input.prefix}${f.path}`;
          const args = [
            's3api',
            'put-object',
            '--bucket',
            input.bucket,
            '--key',
            key,
            '--body',
            path.join(UPLOAD_DIR, f.uploadId),
          ];
          return write(`upload-${i + 1}`, `Upload ${key}`, args, {
            cmd: { bin: 'aws', args, timeoutMs: 600_000 },
          });
        }),
        cleanup: async () => {
          for (const f of files)
            rmSync(path.join(UPLOAD_DIR, f.uploadId), { force: true });
        },
      };
    },
  },
];
