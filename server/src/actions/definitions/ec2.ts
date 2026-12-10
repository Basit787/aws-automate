import { z } from 'zod';
import { awsRead, defaultVpcId, tagName, write } from '../lib/helpers.js';
import { type Action, ActionError, type Step, type WriteAction } from '../types.js';
import { roleChoice, roleSteps } from './iam.js';

const ids = z.array(z.string().regex(/^i-[0-9a-f]{8,17}$/, 'not an instance id')).min(1).max(20);
const AMI_PARAM = '/aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64';

type Instance = {
  InstanceId: string;
  InstanceType: string;
  State: { Name: string };
  PublicIpAddress?: string;
  LaunchTime: string;
  Tags?: { Key: string; Value: string }[];
};

function stateAction(
  id: string,
  verb: string,
  cli: string,
  level: 'edit' | 'delete',
  iam: string,
): WriteAction<{ ids: string[] }> {
  return {
    id,
    service: 'ec2',
    level,
    mutating: true,
    description: `${verb} EC2 instances by id.`,
    inputSchema: z.object({ ids }),
    iamActions: [iam],
    async prepare(input) {
      return {
        actionId: id,
        input,
        title: `${verb} ${input.ids.join(', ')}`,
        destructive: level === 'delete',
        facts: [],
        steps: [write(cli, `${verb} ${input.ids.length} instance(s)`, ['ec2', cli, '--instance-ids', ...input.ids])],
      };
    },
  };
}

export const ec2Actions: Action[] = [
  {
    id: 'ec2_list_instances',
    service: 'ec2',
    level: 'view',
    mutating: false,
    listing: true,
    description: 'List EC2 instances in the current region.',
    inputSchema: z.object({}),
    iamActions: ['ec2:DescribeInstances'],
    async read(_input, ctx) {
      const out = await awsRead<{ Reservations?: { Instances: Instance[] }[] }>(ctx, ['ec2', 'describe-instances']);
      return (out.Reservations ?? [])
        .flatMap((r) => r.Instances)
        .map((i) => ({
          id: i.InstanceId,
          name: tagName(i.Tags) ?? '',
          state: i.State.Name,
          type: i.InstanceType,
          publicIp: i.PublicIpAddress ?? '',
          launched: i.LaunchTime,
        }));
    },
  },
  {
    id: 'ec2_launch_instance',
    service: 'ec2',
    level: 'create',
    mutating: true,
    description: 'Launch EC2 instance(s) from the latest Amazon Linux 2023 AMI in the default VPC.',
    inputSchema: z.object({
      name: z.string().regex(/^[\w.-]{1,64}$/, 'letters, digits, . _ - only'),
      instanceType: z.string().regex(/^[a-z0-9]+\.[a-z0-9]+$/).default('t3.micro'),
      keyName: z.string().optional(),
      count: z.number().int().min(1).max(5).default(1),
      role: roleChoice.optional(),
    }),
    iamActions: ['ec2:RunInstances', 'ec2:CreateTags', 'ssm:GetParameters'],
    async prepare(input, ctx) {
      const ssm = await awsRead<{ Parameters?: { Value: string }[] }>(
        ctx,
        ['ssm', 'get-parameters', '--names', AMI_PARAM],
        'Looking up latest Amazon Linux AMI',
      );
      const ami = ssm.Parameters?.[0]?.Value;
      if (!ami) throw new ActionError('Could not find the Amazon Linux 2023 AMI in this region.');
      const vpc = await defaultVpcId(ctx);
      const args = [
        'ec2',
        'run-instances',
        '--image-id',
        ami,
        '--instance-type',
        input.instanceType,
        '--count',
        String(input.count),
        '--tag-specifications',
        `ResourceType=instance,Tags=[{Key=Name,Value=${input.name}}]`,
      ];
      if (input.keyName) args.push('--key-name', input.keyName);
      const facts = [`AMI ${ami} (Amazon Linux 2023)`, `Default VPC ${vpc}`];
      const steps: Step[] = [];
      if (input.role) {
        const role = await roleSteps(ctx, input.role, 'ec2.amazonaws.com');
        steps.push(...role.steps);
        facts.push(...role.facts);
        const profiles = role.created
          ? []
          : (
              await awsRead<{ InstanceProfiles?: { InstanceProfileName: string }[] }>(
                ctx,
                ['iam', 'list-instance-profiles-for-role', '--role-name', input.role.name],
                `Looking up instance profiles of ${input.role.name}`,
              )
            ).InstanceProfiles?.map((p) => p.InstanceProfileName).sort() ?? [];
        // EC2 takes a role through an instance profile; reuse the role's own or create one named after it
        const profile = profiles[0] ?? input.role.name;
        if (!profiles.length) {
          steps.push(
            write('profile-create', `Create instance profile ${profile}`, [
              'iam',
              'create-instance-profile',
              '--instance-profile-name',
              profile,
            ]),
            write('profile-add-role', `Add role ${input.role.name} to instance profile ${profile}`, [
              'iam',
              'add-role-to-instance-profile',
              '--instance-profile-name',
              profile,
              '--role-name',
              input.role.name,
            ]),
          );
        }
        args.push('--iam-instance-profile', `Name=${profile}`);
      }
      // a new role or instance profile takes a few seconds before EC2 accepts it
      steps.push(write('run', 'Launch instance(s)', args, steps.length ? { retry: { times: 6, delayMs: 5000 } } : {}));
      return {
        actionId: 'ec2_launch_instance',
        input,
        title: `Launch ${input.count} × ${input.instanceType} named ${input.name}`,
        destructive: false,
        warning: 'Running instances cost money until stopped or terminated.',
        facts,
        steps,
      };
    },
  },
  stateAction('ec2_start_instances', 'Start', 'start-instances', 'edit', 'ec2:StartInstances'),
  stateAction('ec2_stop_instances', 'Stop', 'stop-instances', 'edit', 'ec2:StopInstances'),
  stateAction('ec2_reboot_instances', 'Reboot', 'reboot-instances', 'edit', 'ec2:RebootInstances'),
  stateAction('ec2_terminate_instances', 'Terminate', 'terminate-instances', 'delete', 'ec2:TerminateInstances'),
];
