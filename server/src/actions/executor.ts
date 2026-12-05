import type { StepAuditInput } from './repositories/audit.repository.js';
import { resolveRefs, writeSignature } from './lib/format.js';
import { getPath } from './lib/path.js';
import type { ActionCtx, ExecResult, Plan, StepEvent, WriteAction } from './types.js';

const MAX_EVENT_OUTPUT = 4000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type ExecuteOptions = { skipRecheck?: boolean };

/**
 * Run an approved plan. Before any write, re-prepare the action: if the write
 * commands differ from what the user approved, return `needs_approval` and run nothing.
 */
export async function execute(
  plan: Plan,
  action: WriteAction,
  ctx: ActionCtx,
  audit: { append: (entry: StepAuditInput) => Promise<void> },
  onEvent: (e: StepEvent) => void,
  opts: ExecuteOptions = {},
): Promise<ExecResult> {
  try {
    if (!opts.skipRecheck) {
      let fresh: Plan;
      try {
        fresh = await action.prepare(plan.input, ctx);
      } catch (e) {
        return { status: 'error', failedStep: 'recheck', error: (e as Error).message, completed: [] };
      }
      const a = writeSignature(plan);
      const b = writeSignature(fresh);
      if (a.length !== b.length || a.some((x, i) => x !== b[i])) {
        return { status: 'needs_approval', plan: fresh };
      }
    }

    const captures: Record<string, unknown> = {};
    const outputs: Record<string, unknown> = {};
    const completed: string[] = [];

    for (const step of plan.steps) {
      onEvent({ stepId: step.id, status: 'running' });
      let cmd;
      try {
        cmd = {
          ...step.cmd,
          args: step.cmd.args.map((a) => resolveRefs(a, captures)),
          stdin: step.stdinFrom ? String(captures[step.stdinFrom] ?? '') : step.cmd.stdin,
        };
      } catch (e) {
        onEvent({ stepId: step.id, status: 'error', output: (e as Error).message });
        return { status: 'error', failedStep: step.id, error: (e as Error).message, completed };
      }

      const attempts = (step.retry?.times ?? 0) + 1;
      let res = await ctx.run(cmd);
      for (let i = 1; i < attempts && res.exitCode !== 0; i++) {
        await sleep(step.retry!.delayMs);
        res = await ctx.run(cmd);
      }
      if (step.kind === 'write') {
        await audit.append({
          actionId: plan.actionId,
          planTitle: plan.title,
          stepId: step.id,
          cmd: [cmd.bin, ...cmd.args],
          exitCode: res.exitCode,
        });
      }

      let error: string | undefined;
      if (res.exitCode !== 0) error = res.stderr.trim() || `exit code ${res.exitCode}`;
      else if (step.failIfEmpty && !res.stdout.trim()) error = step.failIfEmpty;
      if (error) {
        onEvent({ stepId: step.id, status: 'error', output: error.slice(0, MAX_EVENT_OUTPUT) });
        return { status: 'error', failedStep: step.id, error, completed };
      }

      for (const [name, expr] of Object.entries(step.capture ?? {})) {
        captures[`${step.id}.${name}`] = expr === '$raw' ? res.stdout.trim() : getPath(res.json, expr);
      }
      if (!step.sensitive) outputs[step.id] = res.json ?? res.stdout.trim();
      completed.push(step.id);
      onEvent({
        stepId: step.id,
        status: 'ok',
        output: step.sensitive ? undefined : (res.stdout.trim() || '(ok)').slice(0, MAX_EVENT_OUTPUT),
      });
    }

    let summary: string;
    try {
      summary = plan.summaryTemplate ? resolveRefs(plan.summaryTemplate, captures) : `${plan.title}: done`;
    } catch {
      summary = `${plan.title}: done`;
    }
    return { status: 'ok', summary, outputs };
  } finally {
    await plan.cleanup?.().catch(() => undefined);
  }
}
