import { CheckIcon, CircleIcon, Loader2Icon, XIcon } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import type { PlanStep as PlanStepView, StepEvent } from '@/types';

type PlanStepProps = { step: PlanStepView; event?: StepEvent };

const icons = {
  running: <Loader2Icon className="size-3 animate-spin text-primary" />,
  ok: <CheckIcon className="size-3 text-success" />,
  error: <XIcon className="size-3 text-destructive" />,
};

export const PlanStep = ({ step, event }: PlanStepProps) => {
  return (
    <li className="text-xs">
      <div className="flex items-center gap-2">
        {event ? (
          icons[event.status]
        ) : (
          <CircleIcon className="size-3 text-muted-foreground" />
        )}
        <span>{step.summary}</span>
        {step.kind === 'write' && <Badge variant="secondary">write</Badge>}
      </div>
      <code className="mt-1 ml-5 block rounded bg-muted px-2 py-1 font-mono text-[11px] break-all whitespace-pre-wrap text-muted-foreground">
        {step.display}
      </code>
      {event?.status === 'error' && event.output && (
        <pre className="mt-1 ml-5 text-[11px] break-all whitespace-pre-wrap text-destructive">
          {event.output}
        </pre>
      )}
    </li>
  );
};
