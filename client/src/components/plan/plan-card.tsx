import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { PlanPhase, PlanRun } from '@/lib/plan-run';

import { PlanItem } from './plan-item';

type PlanCardProps = {
  run: PlanRun;
  isBusy?: boolean;
  onApprove?: () => void;
  onReject?: (note: string) => void;
};

const phaseText: Record<PlanPhase, string> = {
  pending: '',
  running: 'Running…',
  done: 'Finished',
  rejected: 'Rejected',
  skipped: 'Skipped (you sent a new message)',
  superseded: 'Replaced by an updated plan',
};

export const PlanCard = ({
  run,
  isBusy = false,
  onApprove,
  onReject,
}: PlanCardProps) => {
  const [note, setNote] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  const destructive = run.bundle.items.some((i) => i.plan.destructive);
  const canDecide = run.phase === 'pending' && !!onApprove && !!onReject;

  const confirmReject = () => {
    onReject?.(note);
  };

  return (
    <div
      className={`min-w-0 rounded-lg border bg-background/60 ${destructive ? 'border-destructive/60' : 'border-primary/40'}`}
    >
      {run.bundle.reason && (
        <div className="border-b px-3 py-2 text-xs text-warning">
          {run.bundle.reason}
        </div>
      )}
      {run.bundle.items.map((item, index) => (
        <PlanItem
          key={`${run.bundle.id}-${item.toolUseId ?? item.plan.actionId}`}
          plan={item.plan}
          index={index}
          steps={run.steps}
          result={run.results.find((r) => r.index === index)}
        />
      ))}
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        {canDecide && isRejecting && (
          <div className="flex w-full flex-wrap gap-2">
            <Input
              placeholder="Optional note for the assistant"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="flex-1"
            />
            <Button variant="outline" onClick={confirmReject} disabled={isBusy}>
              Confirm reject
            </Button>
            <Button variant="ghost" onClick={() => setIsRejecting(false)}>
              Cancel
            </Button>
          </div>
        )}
        {canDecide && !isRejecting && (
          <div className="flex gap-2">
            <Button
              variant={destructive ? 'destructive' : 'default'}
              onClick={onApprove}
              disabled={isBusy}
            >
              Approve & run
            </Button>
            <Button
              variant="outline"
              onClick={() => setIsRejecting(true)}
              disabled={isBusy}
            >
              Reject
            </Button>
          </div>
        )}
        {run.phase !== 'pending' && (
          <span className="text-xs text-muted-foreground">
            {phaseText[run.phase]}
          </span>
        )}
      </div>
    </div>
  );
};
