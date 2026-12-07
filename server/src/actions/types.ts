import type { z } from 'zod';
import type { CliResult, Command, Provider } from '../aws/types.js';
import type { Level, ServiceId } from '../permissions/catalog.js';

export type ActionCtx = {
  run(cmd: Command): Promise<CliResult>;
  /** defaults to aws */
  provider?: Provider;
  /** AWS region, or Azure location */
  region: string;
  /** Azure only */
  subscriptionId?: string;
  account: string;
  /** set when the account points at a local emulator (Floci, LocalStack) */
  endpointUrl?: string;
  /** registry the host Docker daemon can push to for emulator accounts */
  emulatorRegistry: string;
  /** Extra info for identity tools. */
  info: { permissionSummary: () => string; whoami: () => unknown };
};

export type Step = {
  id: string;
  kind: 'read' | 'write';
  summary: string;
  cmd: Command;
  /** name → getPath expression on the JSON output, or '$raw' for trimmed stdout */
  capture?: Record<string, string>;
  /** 'stepId.name' of an earlier capture to pass on stdin */
  stdinFrom?: string;
  retry?: { times: number; delayMs: number };
  /** fail the step when stdout is empty */
  failIfEmpty?: string;
  /** never emit this step's output (e.g. registry password) */
  sensitive?: boolean;
};

export type Plan = {
  actionId: string;
  /** set by ActionsService: the account the plan was prepared for, and runs against */
  accountId?: string;
  accountName?: string;
  input: unknown;
  title: string;
  destructive: boolean;
  warning?: string;
  facts: string[];
  steps: Step[];
  /** e.g. 'Deployed: http://{{eni.ip}}:3000' */
  summaryTemplate?: string;
  /** server-only, not serialized */
  cleanup?: () => Promise<void>;
};

type Base<I> = {
  id: string;
  service: ServiceId;
  level: Level;
  description: string;
  inputSchema: z.ZodType<I>;
  /** defaults to the provider of `service`; 'any' for cloud-neutral tools */
  provider?: Provider | 'any';
  /** IAM actions (AWS) or RBAC operations (Azure) */
  iamActions: string[];
  /** always offered regardless of permissions */
  alwaysAvailable?: boolean;
};

export type ViewAction<I = any> = Base<I> & {
  mutating: false;
  /** used by GET /services/:service/resources */
  listing?: boolean;
  read(input: I, ctx: ActionCtx): Promise<unknown>;
};

export type WriteAction<I = any> = Base<I> & {
  mutating: true;
  prepare(input: I, ctx: ActionCtx): Promise<Plan>;
};

export type Action<I = any> = ViewAction<I> | WriteAction<I>;

export type PlanBundle = {
  id: string;
  items: { toolUseId?: string; plan: Plan }[];
  createdAt: number;
};

export type StepEvent = { stepId: string; status: 'running' | 'ok' | 'error'; output?: string };

export type ExecResult =
  | { status: 'ok'; summary: string; outputs: Record<string, unknown> }
  | { status: 'error'; failedStep: string; error: string; completed: string[] }
  | { status: 'needs_approval'; plan: Plan };

/** A user-facing error from prepare/read (bad input, resource state). */
export class ActionError extends Error {}
