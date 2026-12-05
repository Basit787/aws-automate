import { TriangleAlertIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import type { PlanView, ResultEvent, StepEvent } from '@/types';

import { PlanStep } from './plan-step';

type PlanItemProps = {
  plan: PlanView;
  index: number;
  steps: Record<string, StepEvent>;
  result?: ResultEvent;
};

export const PlanItem = ({ plan, index, steps, result }: PlanItemProps) => {
  return (
    <div className="border-b px-3 py-3 last:border-b-0">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">{plan.title}</span>
        {plan.accountName && (
          <Badge variant="outline">in {plan.accountName}</Badge>
        )}
        {plan.destructive && <Badge variant="destructive">destructive</Badge>}
        {plan.actionId === 'run_aws_command' && (
          <Badge variant="destructive">not a built-in action</Badge>
        )}
      </div>
      {plan.warning && (
        <p className="mb-2 flex items-center gap-1 text-xs text-warning">
          <TriangleAlertIcon className="size-3" />
          {plan.warning}
        </p>
      )}
      {plan.facts.length > 0 && (
        <ul className="mb-2 space-y-0.5 text-xs text-muted-foreground">
          {plan.facts.map((f) => (
            <li key={f} className="break-all">
              · {f}
            </li>
          ))}
        </ul>
      )}
      <ol className="space-y-1.5">
        {plan.steps.map((s) => (
          <PlanStep key={s.id} step={s} event={steps[`${index}:${s.id}`]} />
        ))}
      </ol>
      {result && (
        <p
          className={`mt-2 text-sm ${result.status === 'ok' ? 'text-success' : 'text-destructive'}`}
        >
          {result.status === 'ok' ? result.summary : `Failed: ${result.error}`}
        </p>
      )}
    </div>
  );
};
