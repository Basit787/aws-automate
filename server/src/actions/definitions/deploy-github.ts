import { rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { awsRead, awsTry, defaultVpcId, isNotFound, read, shortHash, write } from '../lib/helpers.js';
import { describeCluster, describeService } from './ecs.js';
import { ActionError, type Step, type WriteAction } from '../types.js';
import { secretGrant, secretKeys, secretName } from './data-services.js';
import { roleChoice, roleSteps } from './iam.js';

export const BUILD_TIMEOUT_MS = 900_000;
export const WAIT_TIMEOUT_MS = 600_000;
const EXEC_ROLE = 'ecsTaskExecutionRole';
const TASK_TRUST = JSON.stringify({
  Version: '2012-10-17',
  Statement: [{ Effect: 'Allow', Principal: { Service: 'ecs-tasks.amazonaws.com' }, Action: 'sts:AssumeRole' }],
});

const input = z.object({
  repoUrl: z
    .string()
    .regex(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+?(\.git)?\/?$/, 'must be a public https://github.com/owner/repo URL'),
  branch: z.string().regex(/^[\w./-]+$/).optional(),
  containerPort: z.number().int().min(1).max(65535),
  cpu: z.enum(['256', '512', '1024', '2048', '4096']).default('256'),
  memory: z.enum(['512', '1024', '2048', '3072', '4096', '8192']).default('512'),
  serviceName: z.string().regex(/^[a-z0-9-]{1,40}$/).optional(),
  cluster: z.string().regex(/^[A-Za-z0-9_-]{1,255}$/).default('aa-default'),
  taskRole: roleChoice.optional(),
  secret: secretName.optional(),
});
type Input = z.infer<typeof input>;

export function serviceNameFrom(repoUrl: string): string {
  const repo = repoUrl.replace(/\/$/, '').replace(/\.git$/, '').split('/').pop() ?? 'app';
  return repo.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'app';
}

export const deployGithub: WriteAction<Input> = {
  id: 'ecs_deploy_github',
  service: 'ecs',
  level: 'create',
  mutating: true,
  description:
    'Deploy a public GitHub repo that has a Dockerfile at its root to ECS Fargate: clone, docker build, push to ECR, create cluster/task definition/service with a public IP, and return the URL. Re-running updates the existing service.',
  inputSchema: input,
  iamActions: [
    'ecr:CreateRepository',
    'ecr:DescribeRepositories',
    'ecr:GetAuthorizationToken',
    'ecr:PutImage',
    'ecr:InitiateLayerUpload',
    'ecr:UploadLayerPart',
    'ecr:CompleteLayerUpload',
    'ecr:BatchCheckLayerAvailability',
    'ecs:CreateCluster',
    'ecs:DescribeClusters',
    'ecs:RegisterTaskDefinition',
    'ecs:CreateService',
    'ecs:UpdateService',
    'ecs:DescribeServices',
    'ecs:ListTasks',
    'ecs:DescribeTasks',
    'iam:GetRole',
    'iam:CreateRole',
    'iam:AttachRolePolicy',
    'iam:PassRole',
    'ec2:DescribeVpcs',
    'ec2:DescribeSubnets',
    'ec2:DescribeSecurityGroups',
    'ec2:CreateSecurityGroup',
    'ec2:AuthorizeSecurityGroupIngress',
    'ec2:DescribeNetworkInterfaces',
    'logs:CreateLogGroup',
    'logs:DescribeLogGroups',
  ],
  async prepare(inp, ctx) {
    const svc = inp.serviceName ?? serviceNameFrom(inp.repoUrl);
    const repoUrl = inp.repoUrl.replace(/\/$/, '');
    const facts: string[] = [];
    const steps: Step[] = [];

    const ls = await ctx.run({ bin: 'git', args: ['ls-remote', repoUrl, inp.branch ?? 'HEAD'], timeoutMs: 30_000 });
    if (ls.exitCode !== 0 || !ls.stdout.trim()) {
      throw new ActionError(`Repo ${repoUrl}${inp.branch ? ` (branch ${inp.branch})` : ''} is not reachable or is private.`);
    }
    const commit = ls.stdout.trim().split(/\s/)[0].slice(0, 12);
    facts.push(`Repo reachable at commit ${commit}`);

    const isEmulator = !!ctx.endpointUrl;
    const dir = path.join(tmpdir(), `aa-deploy-${svc}-${shortHash(repoUrl, inp.branch ?? '', commit)}`);
    const logGroup = `/ecs/${svc}`;

    // --- lookups (read-only) ---
    const repo = await awsTry(ctx, ['ecr', 'describe-repositories', '--repository-names', svc]);
    const repoExists = repo.exitCode === 0;
    if (!repoExists && !isNotFound(repo)) throw new ActionError(`Checking ECR repo failed: ${repo.stderr.trim()}`);
    facts.push(repoExists ? `ECR repo ${svc} exists` : `ECR repo ${svc} will be created`);

    // real AWS: the registry ECR reports; emulators: a plain registry the host Docker daemon can reach
    let registry = ctx.emulatorRegistry;
    if (!isEmulator) {
      const auth = await awsRead<{ authorizationData?: { proxyEndpoint?: string }[] }>(ctx, ['ecr', 'get-authorization-token']);
      registry = (auth.authorizationData?.[0]?.proxyEndpoint ?? `${ctx.account}.dkr.ecr.${ctx.region}.amazonaws.com`).replace(/^https?:\/\//, '');
    }
    const pushImage = `${registry}/${svc}:${commit}`;
    const repoUri = repoExists
      ? ((repo.json as { repositories?: { repositoryUri?: string }[] }).repositories?.[0]?.repositoryUri ?? `${registry}/${svc}`)
      : '{{ecr-create.uri}}';
    const taskImage = `${repoUri}:${commit}`;
    facts.push(isEmulator ? `Local emulator: image pushed to ${registry}, no registry login` : `Registry ${registry}`);

    const clusterExists = !!(await describeCluster(ctx, inp.cluster));
    facts.push(clusterExists ? `Cluster ${inp.cluster} exists` : `Cluster ${inp.cluster} will be created`);

    const role = await awsTry(ctx, ['iam', 'get-role', '--role-name', EXEC_ROLE]);
    let roleArn: string;
    if (role.exitCode === 0) {
      roleArn = (role.json as { Role: { Arn: string } }).Role.Arn;
      facts.push(`Role ${EXEC_ROLE} exists`);
    } else if (isNotFound(role)) {
      roleArn = '{{role-create.arn}}';
      facts.push(`Role ${EXEC_ROLE} will be created`);
    } else {
      throw new ActionError(`Checking role ${EXEC_ROLE} failed: ${role.stderr.trim()}`);
    }

    const lg = await awsRead<{ logGroups?: { logGroupName: string }[] }>(ctx, [
      'logs',
      'describe-log-groups',
      '--log-group-name-prefix',
      logGroup,
    ]);
    const logExists = !!lg.logGroups?.some((g) => g.logGroupName === logGroup);

    const vpc = await defaultVpcId(ctx);
    const subnets = await awsRead<{ Subnets?: { SubnetId: string }[] }>(ctx, [
      'ec2',
      'describe-subnets',
      '--filters',
      `Name=vpc-id,Values=${vpc}`,
      'Name=map-public-ip-on-launch,Values=true',
    ]);
    const subnetIds = (subnets.Subnets ?? []).map((s) => s.SubnetId).sort();
    if (!subnetIds.length) throw new ActionError(`Default VPC ${vpc} has no public subnets.`);
    facts.push(`Default VPC ${vpc}, public subnets ${subnetIds.join(', ')}`);

    const sgName = `aa-${svc}-${inp.containerPort}`;
    const sgs = await awsRead<{ SecurityGroups?: { GroupId: string }[] }>(ctx, [
      'ec2',
      'describe-security-groups',
      '--filters',
      `Name=vpc-id,Values=${vpc}`,
      `Name=group-name,Values=${sgName}`,
    ]);
    const existingSg = sgs.SecurityGroups?.[0]?.GroupId;
    facts.push(existingSg ? `Security group ${sgName} (${existingSg}) exists` : `Security group ${sgName} will be created`);

    const existingService = await describeService(ctx, inp.cluster, svc);
    facts.push(existingService ? `Service ${svc} exists; it will be updated` : `Service ${svc} will be created`);

    // --- steps ---
    steps.push(
      {
        id: 'clone',
        kind: 'read',
        summary: `Clone ${repoUrl}`,
        cmd: {
          bin: 'git',
          args: ['clone', '--depth', '1', ...(inp.branch ? ['--branch', inp.branch] : []), repoUrl, dir],
          timeoutMs: 300_000,
        },
      },
      {
        id: 'check-dockerfile',
        kind: 'read',
        summary: 'Check for a Dockerfile at the repo root',
        cmd: { bin: 'git', args: ['-C', dir, 'ls-files', 'Dockerfile'] },
        failIfEmpty: 'No Dockerfile at the repo root. Add one and try again.',
      },
    );
    if (!repoExists) {
      steps.push(
        write('ecr-create', `Create ECR repo ${svc}`, [
          'ecr',
          'create-repository',
          '--repository-name',
          svc,
          '--image-scanning-configuration',
          'scanOnPush=true',
        ], { capture: { uri: 'repository.repositoryUri' } }),
      );
    }
    if (!isEmulator) {
      steps.push(
        {
          id: 'ecr-password',
        kind: 'read',
        summary: 'Get a registry login token',
        cmd: { bin: 'aws', args: ['ecr', 'get-login-password', '--region', ctx.region], raw: true },
        capture: { pw: '$raw' },
        sensitive: true,
      },
      {
        id: 'docker-login',
        kind: 'read',
        summary: 'Log Docker in to ECR',
        cmd: { bin: 'docker', args: ['login', '--username', 'AWS', '--password-stdin', registry] },
          stdinFrom: 'ecr-password.pw',
        },
      );
    }
    steps.push(
      {
        id: 'docker-build',
        kind: 'write',
        summary: 'Build the image (linux/amd64)',
        cmd: { bin: 'docker', args: ['build', '--platform', 'linux/amd64', '-t', pushImage, dir], timeoutMs: BUILD_TIMEOUT_MS },
      },
      {
        id: 'docker-push',
        kind: 'write',
        summary: 'Push the image to ECR',
        cmd: { bin: 'docker', args: ['push', pushImage], timeoutMs: BUILD_TIMEOUT_MS },
      },
    );
    if (!clusterExists) {
      steps.push(
        write('cluster-create', `Create cluster ${inp.cluster}`, [
          'ecs',
          'create-cluster',
          '--cluster-name',
          inp.cluster,
          '--capacity-providers',
          'FARGATE',
        ]),
      );
    }
    if (roleArn.startsWith('{{')) {
      steps.push(
        write('role-create', `Create IAM role ${EXEC_ROLE}`, [
          'iam',
          'create-role',
          '--role-name',
          EXEC_ROLE,
          '--assume-role-policy-document',
          TASK_TRUST,
        ], { capture: { arn: 'Role.Arn' } }),
        write('role-attach', 'Attach AmazonECSTaskExecutionRolePolicy', [
          'iam',
          'attach-role-policy',
          '--role-name',
          EXEC_ROLE,
          '--policy-arn',
          'arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy',
        ]),
      );
    }
    let taskRoleArn: string | undefined;
    if (inp.taskRole) {
      const taskRole = await roleSteps(ctx, inp.taskRole, 'ecs-tasks.amazonaws.com', 'task-role');
      steps.push(...taskRole.steps);
      facts.push(...taskRole.facts);
      taskRoleArn = taskRole.arn;
    }
    let secrets: { name: string; valueFrom: string }[] | undefined;
    if (inp.secret) {
      const grant = await secretGrant(ctx, inp.secret, EXEC_ROLE);
      const keys = await secretKeys(ctx, grant.arn);
      steps.push(grant.step);
      // ECS reads each key at task start, so the values never pass through the app or the task definition
      secrets = keys.map((k) => ({ name: k, valueFrom: `${grant.arn}:${k}::` }));
      facts.push(`Env vars from secret ${inp.secret}: ${keys.join(', ') || 'none'}`);
    }
    if (!logExists) steps.push(write('log-group-create', `Create log group ${logGroup}`, ['logs', 'create-log-group', '--log-group-name', logGroup]));

    const taskDef = {
      family: svc,
      networkMode: 'awsvpc',
      requiresCompatibilities: ['FARGATE'],
      cpu: inp.cpu,
      memory: inp.memory,
      executionRoleArn: roleArn,
      ...(taskRoleArn ? { taskRoleArn } : {}),
      containerDefinitions: [
        {
          name: svc,
          image: taskImage,
          essential: true,
          portMappings: [{ containerPort: inp.containerPort, protocol: 'tcp' }],
          ...(secrets ? { secrets } : {}),
          logConfiguration: {
            logDriver: 'awslogs',
            options: { 'awslogs-group': logGroup, 'awslogs-region': ctx.region, 'awslogs-stream-prefix': svc },
          },
        },
      ],
    };
    steps.push(
      write('taskdef', 'Register task definition', ['ecs', 'register-task-definition', '--cli-input-json', JSON.stringify(taskDef)], {
        capture: { arn: 'taskDefinition.taskDefinitionArn' },
        // a just-created execution role may not be usable for a few seconds
        retry: roleArn.startsWith('{{') || taskRoleArn?.startsWith('{{') ? { times: 5, delayMs: 5000 } : undefined,
      }),
    );

    const sgRef = existingSg ?? '{{sg-create.groupId}}';
    if (!existingSg) {
      steps.push(
        write('sg-create', `Create security group ${sgName}`, [
          'ec2',
          'create-security-group',
          '--group-name',
          sgName,
          '--description',
          `aws-automate ${svc} port ${inp.containerPort}`,
          '--vpc-id',
          vpc,
        ], { capture: { groupId: 'GroupId' } }),
        write('sg-ingress', `Allow inbound TCP ${inp.containerPort} from anywhere`, [
          'ec2',
          'authorize-security-group-ingress',
          '--group-id',
          sgRef,
          '--protocol',
          'tcp',
          '--port',
          String(inp.containerPort),
          '--cidr',
          '0.0.0.0/0',
        ]),
      );
    }
    if (existingService) {
      steps.push(
        write('service-update', `Update service ${svc}`, [
          'ecs',
          'update-service',
          '--cluster',
          inp.cluster,
          '--service',
          svc,
          '--task-definition',
          '{{taskdef.arn}}',
          '--force-new-deployment',
        ]),
      );
    } else {
      steps.push(
        write('service-create', `Create service ${svc}`, [
          'ecs',
          'create-service',
          '--cluster',
          inp.cluster,
          '--service-name',
          svc,
          '--task-definition',
          '{{taskdef.arn}}',
          '--desired-count',
          '1',
          '--launch-type',
          'FARGATE',
          '--network-configuration',
          `awsvpcConfiguration={subnets=[${subnetIds.join(',')}],securityGroups=[${sgRef}],assignPublicIp=ENABLED}`,
        ]),
      );
    }
    steps.push(
      {
        ...read('wait', 'Wait until the service is stable', ['ecs', 'wait', 'services-stable', '--cluster', inp.cluster, '--services', svc]),
        cmd: { bin: 'aws', args: ['ecs', 'wait', 'services-stable', '--cluster', inp.cluster, '--services', svc], raw: true, timeoutMs: WAIT_TIMEOUT_MS },
      },
      read('task-list', 'Find the running task', ['ecs', 'list-tasks', '--cluster', inp.cluster, '--service-name', svc, '--desired-status', 'RUNNING'], {
        capture: { task: 'taskArns[0]' },
      }),
      read('task-describe', 'Find its network interface', ['ecs', 'describe-tasks', '--cluster', inp.cluster, '--tasks', '{{task-list.task}}'], {
        capture: { eni: 'tasks[0].attachments[0].details[?name=networkInterfaceId].value' },
      }),
      read('eni-describe', 'Read its public IP', ['ec2', 'describe-network-interfaces', '--network-interface-ids', '{{task-describe.eni}}'], {
        capture: { ip: 'NetworkInterfaces[0].Association.PublicIp' },
      }),
    );

    return {
      actionId: 'ecs_deploy_github',
      input: inp,
      title: `Deploy ${repoUrl} to ECS service ${svc}`,
      destructive: false,
      warning: `Port ${inp.containerPort} will be open to the internet. Fargate tasks cost money while running.`,
      facts,
      steps,
      summaryTemplate: `Deployed: http://{{eni-describe.ip}}:${inp.containerPort} (this IP changes if the task restarts; no load balancer in v1)`,
      cleanup: () => rm(dir, { recursive: true, force: true }),
    };
  },
};
