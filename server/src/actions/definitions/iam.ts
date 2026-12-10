import { z } from 'zod';
import { awsRead, awsTry, isNotFound, write } from '../lib/helpers.js';
import {
  type Action,
  ActionError,
  type ActionCtx,
  type Step,
} from '../types.js';

export const iamName = z
  .string()
  .regex(
    /^[A-Za-z0-9+=,.@_-]{1,64}$/,
    'IAM names are 1-64 chars: letters, digits and +=,.@_-',
  );
export const policyArn = z
  .string()
  .regex(
    /^arn:aws:iam::(aws|\d{12}):policy\/[A-Za-z0-9+=,.@_/-]+$/,
    'a managed policy ARN, e.g. arn:aws:iam::aws:policy/ReadOnlyAccess',
  );
const kind = z.enum(['user', 'role', 'group']);

export const TRUSTED_SERVICES = [
  'lambda.amazonaws.com',
  'ecs-tasks.amazonaws.com',
  'ec2.amazonaws.com',
] as const;

const flag = {
  user: '--user-name',
  role: '--role-name',
  group: '--group-name',
} as const;

async function exists(
  ctx: ActionCtx,
  k: z.infer<typeof kind>,
  name: string,
): Promise<boolean> {
  const res = await awsTry(ctx, ['iam', `get-${k}`, flag[k], name]);
  return res.exitCode === 0;
}

async function attachedPolicies(
  ctx: ActionCtx,
  k: z.infer<typeof kind>,
  name: string,
): Promise<string[]> {
  const out = await awsRead<{ AttachedPolicies?: { PolicyArn: string }[] }>(
    ctx,
    ['iam', `list-attached-${k}-policies`, flag[k], name],
    `Listing policies of ${name}`,
  );
  return (out.AttachedPolicies ?? []).map((p) => p.PolicyArn).sort();
}

async function inlinePolicies(
  ctx: ActionCtx,
  k: z.infer<typeof kind>,
  name: string,
): Promise<string[]> {
  const out = await awsRead<{ PolicyNames?: string[] }>(
    ctx,
    ['iam', `list-${k}-policies`, flag[k], name],
    `Listing inline policies of ${name}`,
  );
  return (out.PolicyNames ?? []).slice().sort();
}

function detachSteps(
  k: z.infer<typeof kind>,
  name: string,
  attached: string[],
  inline: string[],
): Step[] {
  return [
    ...attached.map((arn, i) =>
      write(`detach-${i}`, `Detach ${arn}`, [
        'iam',
        `detach-${k}-policy`,
        flag[k],
        name,
        '--policy-arn',
        arn,
      ]),
    ),
    ...inline.map((p, i) =>
      write(`inline-${i}`, `Delete inline policy ${p}`, [
        'iam',
        `delete-${k}-policy`,
        flag[k],
        name,
        '--policy-name',
        p,
      ]),
    ),
  ];
}

export function trustPolicy(service: string): string {
  return JSON.stringify({
    Version: '2012-10-17',
    Statement: [
      {
        Effect: 'Allow',
        Principal: { Service: service },
        Action: 'sts:AssumeRole',
      },
    ],
  });
}

/** The role a new resource runs with: an existing one, or a new one created with the ticked policies. */
export const roleChoice = z.object({
  name: iamName,
  create: z.boolean().default(false),
  policyArns: z.array(policyArn).max(10).default([]),
});
export type RoleChoice = z.infer<typeof roleChoice>;

/** Steps that create the chosen role or attach its missing policies; the arn is a {{ref}} when the role is new. */
export async function roleSteps(
  ctx: ActionCtx,
  choice: RoleChoice,
  trustedService: string,
  prefix = 'role',
): Promise<{ arn: string; created: boolean; facts: string[]; steps: Step[] }> {
  const res = await awsTry(ctx, [
    'iam',
    'get-role',
    '--role-name',
    choice.name,
  ]);
  const policies = [...new Set(choice.policyArns)].sort();
  const attach = (arns: string[]) =>
    arns.map((arn, i) =>
      write(`${prefix}-attach-${i + 1}`, `Attach ${arn} to ${choice.name}`, [
        'iam',
        'attach-role-policy',
        '--role-name',
        choice.name,
        '--policy-arn',
        arn,
      ]),
    );
  if (res.exitCode === 0) {
    if (choice.create)
      throw new ActionError(
        `Role ${choice.name} already exists; pick it from the existing roles.`,
      );
    const attached = await attachedPolicies(ctx, 'role', choice.name);
    const missing = policies.filter((p) => !attached.includes(p));
    return {
      arn: (res.json as { Role: { Arn: string } }).Role.Arn,
      created: false,
      facts: [
        `Using role ${choice.name}${missing.length ? ` and attaching ${missing.length} more ${missing.length === 1 ? 'policy' : 'policies'}` : ''}`,
      ],
      steps: attach(missing),
    };
  }
  if (!isNotFound(res))
    throw new ActionError(
      `Checking role ${choice.name} failed: ${res.stderr.trim()}`,
    );
  if (!choice.create)
    throw new ActionError(`Role ${choice.name} does not exist.`);
  return {
    arn: `{{${prefix}-create.arn}}`,
    created: true,
    facts: [
      `Role ${choice.name} will be created with ${policies.length} ${policies.length === 1 ? 'policy' : 'policies'}`,
    ],
    steps: [
      write(
        `${prefix}-create`,
        `Create IAM role ${choice.name} trusted by ${trustedService}`,
        [
          'iam',
          'create-role',
          '--role-name',
          choice.name,
          '--assume-role-policy-document',
          trustPolicy(trustedService),
        ],
        { capture: { arn: 'Role.Arn' } },
      ),
      ...attach(policies),
    ],
  };
}

export const iamActions: Action[] = [
  {
    id: 'iam_role_options',
    service: 'iam',
    level: 'view',
    mutating: false,
    description:
      "Roles a service can assume, with their attached policies, plus the customer managed policies: the choices for a new resource's role.",
    inputSchema: z.object({
      trustedService: z.enum(TRUSTED_SERVICES).optional(),
    }),
    iamActions: [
      'iam:ListRoles',
      'iam:ListAttachedRolePolicies',
      'iam:ListPolicies',
    ],
    async read(input, ctx) {
      const [roles, local] = await Promise.all([
        awsRead<{
          Roles?: {
            RoleName: string;
            Arn: string;
            Path?: string;
            AssumeRolePolicyDocument?: unknown;
          }[];
        }>(ctx, ['iam', 'list-roles']),
        awsRead<{ Policies?: { PolicyName: string; Arn: string }[] }>(ctx, [
          'iam',
          'list-policies',
          '--scope',
          'Local',
        ]),
      ]);
      const usable = (roles.Roles ?? [])
        .filter(
          (r) =>
            !r.Path?.startsWith('/aws-service-role/') &&
            (!input.trustedService ||
              JSON.stringify(r.AssumeRolePolicyDocument ?? '').includes(
                input.trustedService,
              )),
        )
        .sort((a, b) => a.RoleName.localeCompare(b.RoleName))
        .slice(0, 50);
      // policies only for the service's own roles, so this stays a handful of calls
      return {
        roles: await Promise.all(
          usable.map(async (r) => ({
            name: r.RoleName,
            arn: r.Arn,
            policies: input.trustedService
              ? await attachedPolicies(ctx, 'role', r.RoleName)
              : [],
          })),
        ),
        policies: (local.Policies ?? []).map((p) => ({
          name: p.PolicyName,
          arn: p.Arn,
        })),
      };
    },
  },
  {
    id: 'iam_list_identities',
    service: 'iam',
    level: 'view',
    mutating: false,
    listing: true,
    description: 'List IAM users, roles and groups.',
    inputSchema: z.object({}),
    iamActions: ['iam:ListUsers', 'iam:ListRoles', 'iam:ListGroups'],
    async read(_input, ctx) {
      const [users, roles, groups] = await Promise.all([
        awsRead<{
          Users?: { UserName: string; Arn: string; CreateDate: string }[];
        }>(ctx, ['iam', 'list-users']),
        awsRead<{
          Roles?: { RoleName: string; Arn: string; CreateDate: string }[];
        }>(ctx, ['iam', 'list-roles']),
        awsRead<{
          Groups?: { GroupName: string; Arn: string; CreateDate: string }[];
        }>(ctx, ['iam', 'list-groups']),
      ]);
      return [
        ...(users.Users ?? []).map((u) => ({
          kind: 'user',
          name: u.UserName,
          arn: u.Arn,
          created: u.CreateDate,
        })),
        ...(roles.Roles ?? []).map((r) => ({
          kind: 'role',
          name: r.RoleName,
          arn: r.Arn,
          created: r.CreateDate,
        })),
        ...(groups.Groups ?? []).map((g) => ({
          kind: 'group',
          name: g.GroupName,
          arn: g.Arn,
          created: g.CreateDate,
        })),
      ];
    },
  },
  {
    id: 'iam_create_user',
    service: 'iam',
    level: 'create',
    mutating: true,
    description:
      'Create an IAM user, optionally attaching one managed policy and adding it to a group. No access keys are created.',
    inputSchema: z.object({
      name: iamName,
      policyArn: policyArn.optional(),
      group: iamName.optional(),
    }),
    iamActions: [
      'iam:CreateUser',
      'iam:AttachUserPolicy',
      'iam:AddUserToGroup',
    ],
    async prepare(input, ctx) {
      if (await exists(ctx, 'user', input.name))
        throw new ActionError(`User ${input.name} already exists.`);
      if (input.group && !(await exists(ctx, 'group', input.group)))
        throw new ActionError(`Group ${input.group} does not exist.`);
      const steps = [
        write('create', `Create user ${input.name}`, [
          'iam',
          'create-user',
          '--user-name',
          input.name,
        ]),
      ];
      if (input.policyArn) {
        steps.push(
          write('attach', `Attach ${input.policyArn}`, [
            'iam',
            'attach-user-policy',
            '--user-name',
            input.name,
            '--policy-arn',
            input.policyArn,
          ]),
        );
      }
      if (input.group) {
        steps.push(
          write('group', `Add to group ${input.group}`, [
            'iam',
            'add-user-to-group',
            '--user-name',
            input.name,
            '--group-name',
            input.group,
          ]),
        );
      }
      return {
        actionId: 'iam_create_user',
        input,
        title: `Create IAM user ${input.name}`,
        destructive: false,
        facts: [`User ${input.name} does not exist yet`],
        steps,
      };
    },
  },
  {
    id: 'iam_delete_user',
    service: 'iam',
    level: 'delete',
    mutating: true,
    description:
      'Delete an IAM user after removing its access keys, login profile, policies and group memberships.',
    inputSchema: z.object({ name: iamName }),
    iamActions: [
      'iam:DeleteUser',
      'iam:DetachUserPolicy',
      'iam:DeleteUserPolicy',
      'iam:DeleteAccessKey',
      'iam:RemoveUserFromGroup',
      'iam:DeleteLoginProfile',
    ],
    async prepare(input, ctx) {
      if (!(await exists(ctx, 'user', input.name)))
        throw new ActionError(`User ${input.name} does not exist.`);
      const keys = await awsRead<{
        AccessKeyMetadata?: { AccessKeyId: string }[];
      }>(ctx, ['iam', 'list-access-keys', '--user-name', input.name]);
      const groups = await awsRead<{ Groups?: { GroupName: string }[] }>(ctx, [
        'iam',
        'list-groups-for-user',
        '--user-name',
        input.name,
      ]);
      const login = await awsTry(ctx, [
        'iam',
        'get-login-profile',
        '--user-name',
        input.name,
      ]);
      const keyIds = (keys.AccessKeyMetadata ?? [])
        .map((k) => k.AccessKeyId)
        .sort();
      const groupNames = (groups.Groups ?? []).map((g) => g.GroupName).sort();
      const steps: Step[] = [
        ...keyIds.map((id, i) =>
          write(`key-${i}`, 'Delete an access key', [
            'iam',
            'delete-access-key',
            '--user-name',
            input.name,
            '--access-key-id',
            id,
          ]),
        ),
        ...groupNames.map((g, i) =>
          write(`group-${i}`, `Remove from group ${g}`, [
            'iam',
            'remove-user-from-group',
            '--user-name',
            input.name,
            '--group-name',
            g,
          ]),
        ),
        ...detachSteps(
          'user',
          input.name,
          await attachedPolicies(ctx, 'user', input.name),
          await inlinePolicies(ctx, 'user', input.name),
        ),
      ];
      if (login.exitCode === 0)
        steps.push(
          write('login', 'Delete console password', [
            'iam',
            'delete-login-profile',
            '--user-name',
            input.name,
          ]),
        );
      steps.push(
        write('delete', `Delete user ${input.name}`, [
          'iam',
          'delete-user',
          '--user-name',
          input.name,
        ]),
      );
      return {
        actionId: 'iam_delete_user',
        input,
        title: `Delete IAM user ${input.name}`,
        destructive: true,
        facts: [
          `${keyIds.length} access key(s), ${groupNames.length} group(s)`,
        ],
        steps,
      };
    },
  },
  {
    id: 'iam_create_role',
    service: 'iam',
    level: 'create',
    mutating: true,
    description:
      'Create an IAM role that an AWS service (Lambda, ECS tasks, EC2) can assume, optionally attaching one managed policy.',
    inputSchema: z.object({
      name: iamName,
      trustedService: z.enum(TRUSTED_SERVICES),
      policyArn: policyArn.optional(),
    }),
    iamActions: ['iam:CreateRole', 'iam:AttachRolePolicy'],
    async prepare(input, ctx) {
      if (await exists(ctx, 'role', input.name))
        throw new ActionError(`Role ${input.name} already exists.`);
      const trust = trustPolicy(input.trustedService);
      const steps = [
        write(
          'create',
          `Create role ${input.name} trusted by ${input.trustedService}`,
          [
            'iam',
            'create-role',
            '--role-name',
            input.name,
            '--assume-role-policy-document',
            trust,
          ],
        ),
      ];
      if (input.policyArn) {
        steps.push(
          write('attach', `Attach ${input.policyArn}`, [
            'iam',
            'attach-role-policy',
            '--role-name',
            input.name,
            '--policy-arn',
            input.policyArn,
          ]),
        );
      }
      return {
        actionId: 'iam_create_role',
        input,
        title: `Create IAM role ${input.name}`,
        destructive: false,
        facts: [`Role ${input.name} does not exist yet`],
        steps,
      };
    },
  },
  {
    id: 'iam_delete_role',
    service: 'iam',
    level: 'delete',
    mutating: true,
    description:
      'Delete an IAM role after detaching its policies and removing it from instance profiles.',
    inputSchema: z.object({ name: iamName }),
    iamActions: [
      'iam:DeleteRole',
      'iam:DetachRolePolicy',
      'iam:DeleteRolePolicy',
      'iam:RemoveRoleFromInstanceProfile',
    ],
    async prepare(input, ctx) {
      if (!(await exists(ctx, 'role', input.name)))
        throw new ActionError(`Role ${input.name} does not exist.`);
      if (input.name.startsWith('AWSServiceRole'))
        throw new ActionError(
          'Service-linked roles are deleted by the service that owns them.',
        );
      const profiles = await awsRead<{
        InstanceProfiles?: { InstanceProfileName: string }[];
      }>(ctx, [
        'iam',
        'list-instance-profiles-for-role',
        '--role-name',
        input.name,
      ]);
      const profileNames = (profiles.InstanceProfiles ?? [])
        .map((p) => p.InstanceProfileName)
        .sort();
      return {
        actionId: 'iam_delete_role',
        input,
        title: `Delete IAM role ${input.name}`,
        destructive: true,
        facts: [],
        steps: [
          ...profileNames.map((p, i) =>
            write(`profile-${i}`, `Remove from instance profile ${p}`, [
              'iam',
              'remove-role-from-instance-profile',
              '--instance-profile-name',
              p,
              '--role-name',
              input.name,
            ]),
          ),
          ...detachSteps(
            'role',
            input.name,
            await attachedPolicies(ctx, 'role', input.name),
            await inlinePolicies(ctx, 'role', input.name),
          ),
          write('delete', `Delete role ${input.name}`, [
            'iam',
            'delete-role',
            '--role-name',
            input.name,
          ]),
        ],
      };
    },
  },
  {
    id: 'iam_create_group',
    service: 'iam',
    level: 'create',
    mutating: true,
    description:
      'Create an IAM group, optionally attaching one managed policy.',
    inputSchema: z.object({ name: iamName, policyArn: policyArn.optional() }),
    iamActions: ['iam:CreateGroup', 'iam:AttachGroupPolicy'],
    async prepare(input, ctx) {
      if (await exists(ctx, 'group', input.name))
        throw new ActionError(`Group ${input.name} already exists.`);
      const steps = [
        write('create', `Create group ${input.name}`, [
          'iam',
          'create-group',
          '--group-name',
          input.name,
        ]),
      ];
      if (input.policyArn) {
        steps.push(
          write('attach', `Attach ${input.policyArn}`, [
            'iam',
            'attach-group-policy',
            '--group-name',
            input.name,
            '--policy-arn',
            input.policyArn,
          ]),
        );
      }
      return {
        actionId: 'iam_create_group',
        input,
        title: `Create IAM group ${input.name}`,
        destructive: false,
        facts: [`Group ${input.name} does not exist yet`],
        steps,
      };
    },
  },
  {
    id: 'iam_delete_group',
    service: 'iam',
    level: 'delete',
    mutating: true,
    description: 'Delete an IAM group after removing its members and policies.',
    inputSchema: z.object({ name: iamName }),
    iamActions: [
      'iam:DeleteGroup',
      'iam:DetachGroupPolicy',
      'iam:DeleteGroupPolicy',
      'iam:RemoveUserFromGroup',
    ],
    async prepare(input, ctx) {
      const out = await awsRead<{ Users?: { UserName: string }[] }>(
        ctx,
        ['iam', 'get-group', '--group-name', input.name],
        `Looking up group ${input.name}`,
      );
      const members = (out.Users ?? []).map((u) => u.UserName).sort();
      return {
        actionId: 'iam_delete_group',
        input,
        title: `Delete IAM group ${input.name}`,
        destructive: true,
        facts: [`${members.length} member(s)`],
        steps: [
          ...members.map((u, i) =>
            write(`member-${i}`, `Remove ${u}`, [
              'iam',
              'remove-user-from-group',
              '--group-name',
              input.name,
              '--user-name',
              u,
            ]),
          ),
          ...detachSteps(
            'group',
            input.name,
            await attachedPolicies(ctx, 'group', input.name),
            await inlinePolicies(ctx, 'group', input.name),
          ),
          write('delete', `Delete group ${input.name}`, [
            'iam',
            'delete-group',
            '--group-name',
            input.name,
          ]),
        ],
      };
    },
  },
  {
    id: 'iam_attach_policy',
    service: 'iam',
    level: 'edit',
    mutating: true,
    description: 'Attach a managed policy to an IAM user, role or group.',
    inputSchema: z.object({ kind, name: iamName, policyArn }),
    iamActions: [
      'iam:AttachUserPolicy',
      'iam:AttachRolePolicy',
      'iam:AttachGroupPolicy',
    ],
    async prepare(input, ctx) {
      if (!(await exists(ctx, input.kind, input.name)))
        throw new ActionError(
          `The ${input.kind} ${input.name} does not exist.`,
        );
      if (
        (await attachedPolicies(ctx, input.kind, input.name)).includes(
          input.policyArn,
        )
      ) {
        throw new ActionError(
          `${input.policyArn} is already attached to ${input.name}.`,
        );
      }
      return {
        actionId: 'iam_attach_policy',
        input,
        title: `Attach policy to ${input.kind} ${input.name}`,
        destructive: false,
        facts: [],
        steps: [
          write('attach', `Attach ${input.policyArn}`, [
            'iam',
            `attach-${input.kind}-policy`,
            flag[input.kind as keyof typeof flag],
            input.name,
            '--policy-arn',
            input.policyArn,
          ]),
        ],
      };
    },
  },
];
