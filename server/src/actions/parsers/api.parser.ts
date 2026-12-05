import { formatCommand } from '../lib/format.js';
import type { Plan, PlanBundle } from '../types.js';

export type PlanStepDto = { id: string; kind: 'read' | 'write'; summary: string; display: string };

export type PlanDto = {
  actionId: string;
  accountId?: string;
  accountName?: string;
  title: string;
  destructive: boolean;
  warning?: string;
  facts: string[];
  steps: PlanStepDto[];
};

export type BundleDto = { id: string; items: { toolUseId?: string; plan: PlanDto }[] };

export const toPlanDto = (plan: Plan): PlanDto => ({
  actionId: plan.actionId,
  accountId: plan.accountId,
  accountName: plan.accountName,
  title: plan.title,
  destructive: plan.destructive,
  warning: plan.warning,
  facts: plan.facts,
  steps: plan.steps.map((s) => ({ id: s.id, kind: s.kind, summary: s.summary, display: formatCommand(s.cmd, s.stdinFrom) })),
});

export const toBundleDto = (bundle: PlanBundle): BundleDto => ({
  id: bundle.id,
  items: bundle.items.map((i) => ({ toolUseId: i.toolUseId, plan: toPlanDto(i.plan) })),
});
