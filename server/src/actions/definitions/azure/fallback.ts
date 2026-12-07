import { z } from 'zod';
import { type Action, ActionError } from '../../types.js';
import { AZ_WRITE_TIMEOUT_MS } from '../../lib/helpers.js';

const BLOCKED_GROUPS = new Set(['login', 'logout', 'config', 'extension', 'upgrade', 'cloud', 'self-test', 'init', 'interactive', 'feedback']);

const DESTRUCTIVE = /^(delete|purge|remove|deallocate|stop|revoke|disable|reset|regenerate)\b/;

const READ_VERB = /^(list|show|get|exists|check|query|wait|version|find|download-.*|list-.*|show-.*|get-.*|check-.*)$/;

const positional = (args: string[]): string[] => {
  const out: string[] = [];
  for (const a of args) {
    if (a.startsWith('-')) break;
    out.push(a);
  }
  return out;
};

/** The az command's verb: the last word before the first flag, e.g. "list" in `vm list -g x`. */
export const azVerb = (args: string[]): string => positional(args).pop() ?? '';

export const azCommandKind = (args: string[]): 'read' | 'write' => (READ_VERB.test(azVerb(args)) ? 'read' : 'write');

export function validateAzRawArgs(args: string[]): void {
  if (!args.length) throw new ActionError('No command given.');
  if (BLOCKED_GROUPS.has(args[0])) throw new ActionError(`az ${args[0]} is not allowed; the app manages the Azure login and CLI.`);
  const words = positional(args).join(' ');
  if (/^account (set|clear|get-access-token)\b/.test(words) || /^account get-access-token$/.test(words)) {
    throw new ActionError('Changing the subscription or reading access tokens is not allowed.');
  }
  if (/^ad (sp|app) credential\b/.test(words) || /^ad (sp|app) create-for-rbac\b/.test(words)) {
    throw new ActionError('Creating or changing Entra ID credentials is not allowed.');
  }
  if (/^aks get-credentials\b/.test(words)) {
    throw new ActionError('az aks get-credentials writes a kubeconfig on the server; run it on your own machine instead.');
  }
  for (const a of args) {
    if (/^--(subscription|tenant|username|password|service-principal|identity)(=|$)/.test(a)) {
      throw new ActionError(`${a.split('=')[0]} is not allowed; the app manages credentials and the subscription.`);
    }
  }
}

export const azureFallbackAction: Action<{ args: string[]; reason: string }> = {
  id: 'run_azure_command',
  service: 'az-rbac',
  level: 'view',
  mutating: true,
  alwaysAvailable: true,
  provider: 'azure',
  description:
    'Fallback: run any Azure CLI command not covered by a built-in tool. args excludes the leading "az" (e.g. ["storage","account","list"]). Always needs user approval. Prefer built-in tools.',
  inputSchema: z.object({
    args: z.array(z.string()).min(1).max(60),
    reason: z.string().min(1).describe('one sentence on why this command is needed'),
  }),
  iamActions: [],
  async prepare(input) {
    validateAzRawArgs(input.args);
    return {
      actionId: 'run_azure_command',
      input,
      title: 'Raw Azure CLI command (not a built-in action)',
      destructive: DESTRUCTIVE.test(azVerb(input.args)),
      warning: `Not a built-in action. ${input.reason}`,
      facts: [],
      steps: [
        {
          id: 'raw',
          kind: 'write',
          summary: input.reason,
          cmd: { bin: 'az', args: input.args, timeoutMs: AZ_WRITE_TIMEOUT_MS },
        },
      ],
    };
  },
};
