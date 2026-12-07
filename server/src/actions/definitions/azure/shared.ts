import { z } from 'zod';
import { azTry, isNotFound } from '../../lib/helpers.js';
import { type ActionCtx, ActionError } from '../../types.js';

export const resourceGroup = z
  .string()
  .regex(/^[\w.()-]{1,89}[\w()-]$/, 'resource group names are 1-90 chars: letters, digits, _ . ( ) -');
export const resourceName = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9-]{0,62}$/, 'names are 1-63 chars: letters, digits and -');
export const location = z
  .string()
  .regex(/^[a-z][a-z0-9]*$/, 'an Azure location such as eastus or westeurope')
  .optional()
  .describe("defaults to the account's location");

export const nameInGroup = z.object({ name: resourceName, resourceGroup });
export type NameInGroup = z.infer<typeof nameInGroup>;

/** true when the resource exists, false when Azure says it does not; anything else is an error. */
export async function azExists(ctx: ActionCtx, args: string[], what: string): Promise<boolean> {
  const res = await azTry(ctx, args);
  if (res.exitCode === 0) return true;
  if (isNotFound(res)) return false;
  throw new ActionError(`Checking ${what} failed: ${res.stderr.trim()}`);
}

export async function groupExists(ctx: ActionCtx, name: string): Promise<boolean> {
  const res = await azTry(ctx, ['group', 'exists', '--name', name]);
  if (res.exitCode !== 0) throw new ActionError(`Checking resource group ${name} failed: ${res.stderr.trim()}`);
  return res.json === true;
}

export async function requireGroup(ctx: ActionCtx, name: string): Promise<string> {
  if (!(await groupExists(ctx, name))) {
    throw new ActionError(`Resource group ${name} does not exist. Create it first (az_group_create).`);
  }
  return `Resource group ${name} exists`;
}
