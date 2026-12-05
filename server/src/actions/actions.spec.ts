import type { CliResult, Command } from '../aws/types.js';
import { derivePermissionMap } from '../permissions/lib/derive.js';
import { allCatalogActions } from '../permissions/catalog.js';
import { BUILD_TIMEOUT_MS, WAIT_TIMEOUT_MS, deployGithub, serviceNameFrom } from './definitions/deploy-github.js';
import { ec2Actions } from './definitions/ec2.js';
import { fallbackAction } from './definitions/fallback.js';
import { buildZip, lambdaActions } from './definitions/lambda.js';
import { availableFor, getAction } from './registry.js';
import { s3Actions } from './definitions/s3.js';
import { ActionError, type ActionCtx, type WriteAction } from './types.js';
import { unzipSync, strFromU8 } from 'fflate';

const ok = (json: unknown = {}, stdout = JSON.stringify(json)): CliResult => ({ exitCode: 0, stdout, stderr: '', json, timedOut: false });
const err = (stderr: string): CliResult => ({ exitCode: 254, stdout: '', stderr, timedOut: false });

/** Fake ctx: match on "bin arg0 arg1". */
function ctx(map: Record<string, CliResult>, region = 'eu-west-1'): ActionCtx & { calls: Command[] } {
  const calls: Command[] = [];
  return {
    calls,
    run: async (cmd) => {
      calls.push(cmd);
      return map[`${cmd.bin} ${cmd.args[0]} ${cmd.args[1] ?? ''}`.trim()] ?? ok();
    },
    region,
    account: '123456789012',
    emulatorRegistry: '127.0.0.1:5100',
    info: { permissionSummary: () => '', whoami: () => ({}) },
  };
}
const w = (list: { id: string }[], id: string) => list.find((a) => a.id === id) as WriteAction;
const writes = (p: { steps: { id: string; kind: string }[] }) => p.steps.filter((s) => s.kind === 'write').map((s) => s.id);

describe('S3 actions', () => {
  const notFound = { 'aws s3api head-bucket': err('An error occurred (404) when calling the HeadBucket operation: Not Found') };

  it('create in us-east-1 omits LocationConstraint; elsewhere includes it; blocks public access', async () => {
    const a = w(s3Actions, 's3_create_bucket');
    const p1 = await a.prepare({ bucket: 'my-bucket' }, ctx(notFound, 'us-east-1'));
    expect(p1.steps[0].cmd.args.join(' ')).not.toContain('LocationConstraint');
    const p2 = await a.prepare({ bucket: 'my-bucket' }, ctx(notFound, 'ap-south-1'));
    expect(p2.steps[0].cmd.args).toContain('LocationConstraint=ap-south-1');
    expect(p2.steps[1].cmd.args).toContain('put-public-access-block');
  });

  it('create refuses a name owned by another account', async () => {
    const a = w(s3Actions, 's3_create_bucket');
    await expect(a.prepare({ bucket: 'taken' }, ctx({ 'aws s3api head-bucket': err('(403) Forbidden') }))).rejects.toBeInstanceOf(ActionError);
  });

  it('delete of a non-empty bucket throws; empty is destructive', async () => {
    const full = ctx({ 'aws s3api list-objects-v2': ok({ Contents: [{ Key: 'a' }] }) });
    await expect(w(s3Actions, 's3_delete_bucket').prepare({ bucket: 'b-1' }, full)).rejects.toThrow(/not empty/);
    expect((await w(s3Actions, 's3_empty_bucket').prepare({ bucket: 'b-1' }, full)).destructive).toBe(true);
  });
});

describe('EC2 actions', () => {
  it('launch bakes the AMI from SSM into run-instances', async () => {
    const c = ctx({
      'aws ssm get-parameters': ok({ Parameters: [{ Value: 'ami-123' }] }),
      'aws ec2 describe-vpcs': ok({ Vpcs: [{ VpcId: 'vpc-1' }] }),
    });
    const p = await w(ec2Actions, 'ec2_launch_instance').prepare({ name: 'web', instanceType: 't3.micro', count: 1 }, c);
    expect(p.steps[0].cmd.args).toEqual(expect.arrayContaining(['--image-id', 'ami-123']));
  });

  it('launch without a default VPC throws', async () => {
    const c = ctx({ 'aws ssm get-parameters': ok({ Parameters: [{ Value: 'ami-1' }] }), 'aws ec2 describe-vpcs': ok({ Vpcs: [] }) });
    await expect(w(ec2Actions, 'ec2_launch_instance').prepare({ name: 'w', instanceType: 't3.micro', count: 1 }, c)).rejects.toThrow(/No default VPC/);
  });

  it('terminate is destructive', async () => {
    const p = await w(ec2Actions, 'ec2_terminate_instances').prepare({ ids: ['i-0123456789abcdef0'] }, ctx({}));
    expect(p.destructive).toBe(true);
  });
});

describe('Lambda actions', () => {
  const noFn = { 'aws lambda get-function': err('ResourceNotFoundException: Function not found') };
  const input = { name: 'hello', runtime: 'nodejs22.x', handler: 'index.handler', code: { files: [{ path: 'index.mjs', content: 'export const handler = async () => 1;' }] }, memory: 128, timeout: 10 };

  it('without a role adds create-role + attach and retries create', async () => {
    const p = await w(lambdaActions, 'lambda_create_function').prepare(input, ctx({ ...noFn, 'aws iam get-role': err('NoSuchEntity') }));
    expect(writes(p)).toEqual(['role-create', 'role-attach', 'create']);
    expect(p.steps[2].retry).toBeDefined();
    await p.cleanup?.();
  });

  it('with an existing role adds no role steps', async () => {
    const p = await w(lambdaActions, 'lambda_create_function').prepare(
      input,
      ctx({ ...noFn, 'aws iam get-role': ok({ Role: { Arn: 'arn:aws:iam::1:role/aa-lambda-basic' } }) }),
    );
    expect(writes(p)).toEqual(['create']);
    await p.cleanup?.();
  });

  it('zip contains the given files and is deterministic', () => {
    const z1 = buildZip(input.code);
    expect(strFromU8(unzipSync(z1)['index.mjs'])).toContain('handler');
    expect(Buffer.from(buildZip(input.code)).equals(Buffer.from(z1))).toBe(true);
  });
});

describe('GitHub → ECS deploy', () => {
  const base = {
    'git ls-remote https://github.com/acme/web-app': ok(undefined, 'abcdef1234567890\tHEAD\n'),
    'aws ec2 describe-vpcs': ok({ Vpcs: [{ VpcId: 'vpc-1' }] }),
    'aws ec2 describe-subnets': ok({ Subnets: [{ SubnetId: 'subnet-b' }, { SubnetId: 'subnet-a' }] }),
    'aws ecr get-authorization-token': ok({ authorizationData: [{ proxyEndpoint: 'https://123456789012.dkr.ecr.eu-west-1.amazonaws.com' }] }),
  };
  const missing = {
    ...base,
    'aws ecr describe-repositories': err('RepositoryNotFoundException'),
    'aws ecs describe-clusters': ok({ clusters: [] }),
    'aws iam get-role': err('NoSuchEntity'),
    'aws logs describe-log-groups': ok({ logGroups: [] }),
    'aws ec2 describe-security-groups': ok({ SecurityGroups: [] }),
    'aws ecs describe-services': ok({ services: [] }),
  };
  const existing = {
    ...base,
    'aws ecr describe-repositories': ok({ repositories: [{}] }),
    'aws ecs describe-clusters': ok({ clusters: [{ clusterName: 'aa-default', status: 'ACTIVE' }] }),
    'aws iam get-role': ok({ Role: { Arn: 'arn:aws:iam::1:role/ecsTaskExecutionRole' } }),
    'aws logs describe-log-groups': ok({ logGroups: [{ logGroupName: '/ecs/web-app' }] }),
    'aws ec2 describe-security-groups': ok({ SecurityGroups: [{ GroupId: 'sg-1' }] }),
    'aws ecs describe-services': ok({ services: [{ serviceName: 'web-app', status: 'ACTIVE' }] }),
  };
  const input = { repoUrl: 'https://github.com/acme/web-app', containerPort: 3000, cpu: '256', memory: '512', cluster: 'aa-default' };

  it('rejects non-GitHub URLs', () => {
    expect(deployGithub.inputSchema.safeParse({ ...input, repoUrl: 'https://evil.com/x/y' }).success).toBe(false);
    expect(serviceNameFrom('https://github.com/acme/My_Repo.git')).toBe('my-repo');
  });

  it('creates every missing resource', async () => {
    const p = await deployGithub.prepare(input as any, ctx(missing));
    expect(writes(p)).toEqual([
      'ecr-create',
      'docker-build',
      'docker-push',
      'cluster-create',
      'role-create',
      'role-attach',
      'log-group-create',
      'taskdef',
      'sg-create',
      'sg-ingress',
      'service-create',
    ]);
    const svc = p.steps.find((s) => s.id === 'service-create')!;
    expect(svc.cmd.args.join(' ')).toContain('securityGroups=[{{sg-create.groupId}}]');
    expect(svc.cmd.args.join(' ')).toContain('subnets=[subnet-a,subnet-b]');
    await p.cleanup?.();
  });

  it('skips existing resources and updates an existing service', async () => {
    const p = await deployGithub.prepare(input as any, ctx(existing));
    expect(writes(p)).toEqual(['docker-build', 'docker-push', 'taskdef', 'service-update']);
  });

  it('uses long timeouts for build/push and wait', async () => {
    const p = await deployGithub.prepare(input as any, ctx(missing));
    const t = (id: string) => p.steps.find((s) => s.id === id)!.cmd.timeoutMs;
    expect(t('docker-build')).toBe(BUILD_TIMEOUT_MS);
    expect(t('docker-push')).toBe(BUILD_TIMEOUT_MS);
    expect(t('wait')).toBe(WAIT_TIMEOUT_MS);
    expect(p.steps.find((s) => s.id === 'ecr-password')!.sensitive).toBe(true);
  });

  it('real AWS logs in to the reported registry and tags with the repo uri', async () => {
    const p = await deployGithub.prepare(input as any, ctx(missing));
    expect(p.steps.find((s) => s.id === 'docker-login')!.cmd.args).toContain('123456789012.dkr.ecr.eu-west-1.amazonaws.com');
    const taskdef = p.steps.find((s) => s.id === 'taskdef')!.cmd.args.join(' ');
    expect(taskdef).toContain('{{ecr-create.uri}}:abcdef123456');
  });

  it('a local emulator pushes to the emulator registry without docker login', async () => {
    const c = { ...ctx(existing), endpointUrl: 'http://floci:4566' };
    (c as any).run = ctx({
      ...existing,
      'aws ecr describe-repositories': ok({ repositories: [{ repositoryUri: '000000000000.dkr.ecr.eu-west-1.localhost:4566/web-app' }] }),
    }).run;
    const p = await deployGithub.prepare(input as any, c);
    expect(p.steps.map((s) => s.id)).not.toContain('docker-login');
    expect(p.steps.find((s) => s.id === 'docker-push')!.cmd.args).toEqual(['push', '127.0.0.1:5100/web-app:abcdef123456']);
    expect(p.steps.find((s) => s.id === 'taskdef')!.cmd.args.join(' ')).toContain('000000000000.dkr.ecr.eu-west-1.localhost:4566/web-app:abcdef123456');
  });

  it('refuses an unreachable repo', async () => {
    await expect(deployGithub.prepare(input as any, ctx({ ...missing, 'git ls-remote https://github.com/acme/web-app': err('not found') }))).rejects.toThrow(
      /not reachable/,
    );
  });
});

describe('fallback run_aws_command', () => {
  const prep = (args: string[]) => (fallbackAction as WriteAction).prepare({ args, reason: 'r' }, ctx({}));
  it('marks deletes destructive', async () => {
    expect((await prep(['dynamodb', 'delete-table', '--table-name', 't'])).destructive).toBe(true);
    expect((await prep(['dynamodb', 'list-tables'])).destructive).toBe(false);
  });
  it.each([
    [['s3', 'ls', '--profile', 'other']],
    [['configure', 'list']],
    [['iam', 'create-access-key']],
    [['notaservice', 'x']],
    [['s3', 'ls', '--endpoint-url=http://evil']],
  ])('rejects %j', async (args) => {
    await expect(prep(args)).rejects.toBeInstanceOf(ActionError);
  });
});

describe('registry', () => {
  const identity = { account: '1', arn: 'arn:aws:iam::1:user/u', type: 'user' as const };
  it('hides actions whose permissions are denied but keeps unknown and always-available tools', () => {
    const d: Record<string, any> = Object.fromEntries(allCatalogActions().map((a) => [a, 'allowed']));
    d['s3:CreateBucket'] = 'explicitDeny';
    d['ec2:RunInstances'] = 'implicitDeny';
    const map = derivePermissionMap({ identity, source: 'simulated', actionDecisions: d, probes: { ec2: true } });
    const ids = availableFor(map).map((a) => a.id);
    expect(ids).not.toContain('s3_create_bucket');
    expect(ids).toContain('ec2_launch_instance');
    expect(ids).toEqual(expect.arrayContaining(['run_aws_command', 'get_permissions', 'whoami']));
    expect(getAction('ecs_deploy_github')).toBeDefined();
  });
});
