export type PlanStep = {
  id: string;
  kind: 'read' | 'write';
  summary: string;
  display: string;
};

export type PlanView = {
  actionId: string;
  accountId?: string;
  accountName?: string;
  title: string;
  destructive: boolean;
  warning?: string;
  facts: string[];
  steps: PlanStep[];
};

export type Bundle = {
  id: string;
  items: { toolUseId?: string; plan: PlanView }[];
  reason?: string;
};

export type StepEvent = {
  index: number;
  stepId: string;
  status: 'running' | 'ok' | 'error';
  output?: string;
};

export type ResultEvent = {
  index: number;
  status: 'ok' | 'error';
  summary?: string;
  error?: string;
};
