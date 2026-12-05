import type { Bundle, ResultEvent, StepEvent } from '@/types';

export type PlanPhase =
  | 'pending'
  | 'running'
  | 'done'
  | 'rejected'
  | 'skipped'
  | 'superseded';

export type PlanRun = {
  bundle: Bundle;
  phase: PlanPhase;
  steps: Record<string, StepEvent>;
  results: ResultEvent[];
};

export const newPlanRun = (bundle: Bundle): PlanRun => {
  return { bundle, phase: 'pending', steps: {}, results: [] };
};

export const applyStep = (run: PlanRun, e: StepEvent): PlanRun => {
  return { ...run, steps: { ...run.steps, [`${e.index}:${e.stepId}`]: e } };
};

export const applyResult = (run: PlanRun, e: ResultEvent): PlanRun => {
  return { ...run, results: [...run.results, e] };
};
