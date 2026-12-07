import { createHash } from 'node:crypto';
import type { CliResult } from '../../aws/types.js';
import { type ActionCtx, ActionError, type Step } from '../types.js';

/** Run a read-only aws call during prepare/read; throws ActionError on failure. */
export async function awsRead<T = any>(ctx: ActionCtx, args: string[], what?: string): Promise<T> {
  const res = await ctx.run({ bin: 'aws', args, timeoutMs: 30_000 });
  if (res.exitCode !== 0) throw new ActionError(`${what ?? args.slice(0, 2).join(' ')} failed: ${res.stderr.trim()}`);
  return (res.json ?? {}) as T;
}

/** Run a read that may legitimately fail (e.g. "does X exist?"). */
export function awsTry(ctx: ActionCtx, args: string[]): Promise<CliResult> {
  return ctx.run({ bin: 'aws', args, timeoutMs: 30_000 });
}

export function isNotFound(res: CliResult): boolean {
  return /NoSuchEntity|NotFound|not found|does not exist|404|ResourceNotFound|RepositoryNotFound/i.test(res.stderr);
}

export function write(id: string, summary: string, args: string[], extra: Partial<Step> = {}): Step {
  return { id, kind: 'write', summary, cmd: { bin: 'aws', args }, ...extra };
}

export function read(id: string, summary: string, args: string[], extra: Partial<Step> = {}): Step {
  return { id, kind: 'read', summary, cmd: { bin: 'aws', args }, ...extra };
}

export function shortHash(...parts: string[]): string {
  return createHash('sha256').update(parts.join('\0')).digest('hex').slice(0, 12);
}

export async function defaultVpcId(ctx: ActionCtx): Promise<string> {
  const out = await awsRead<{ Vpcs?: { VpcId: string }[] }>(
    ctx,
    ['ec2', 'describe-vpcs', '--filters', 'Name=isDefault,Values=true'],
    'Looking up default VPC',
  );
  const id = out.Vpcs?.[0]?.VpcId;
  if (!id) throw new ActionError(`No default VPC in ${ctx.region}. Create one (aws ec2 create-default-vpc) or pick another region.`);
  return id;
}

export function tagName(tags: { Key: string; Value: string }[] | undefined): string | undefined {
  return tags?.find((t) => t.Key === 'Name')?.Value;
}

export const AZ_WRITE_TIMEOUT_MS = 900_000;

/** Run a read-only az call during prepare/read; throws ActionError on failure. */
export async function azRead<T = any>(ctx: ActionCtx, args: string[], what?: string): Promise<T> {
  const res = await ctx.run({ bin: 'az', args, timeoutMs: 60_000 });
  if (res.exitCode !== 0) throw new ActionError(`${what ?? `az ${args.slice(0, 2).join(' ')}`} failed: ${res.stderr.trim()}`);
  return (res.json ?? {}) as T;
}

/** Run an az read that may legitimately fail (e.g. "does X exist?"). */
export function azTry(ctx: ActionCtx, args: string[]): Promise<CliResult> {
  return ctx.run({ bin: 'az', args, timeoutMs: 60_000 });
}

export function azWrite(id: string, summary: string, args: string[], extra: Partial<Step> = {}): Step {
  return { id, kind: 'write', summary, cmd: { bin: 'az', args, timeoutMs: AZ_WRITE_TIMEOUT_MS }, ...extra };
}
