import { TriangleAlertIcon } from 'lucide-react';
import { useState } from 'react';

import { PlanCard } from '@/components/plan/plan-card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  applyResult,
  applyStep,
  newPlanRun,
  type PlanRun,
} from '@/lib/plan-run';
import { useApprovePlan, usePrepareAction, useRejectPlan } from '../api/hook';
import { coerceValues, type FormSpec, type Row } from '../specs';
import { ActionForm } from './action-form';

type ActionDialogProps = {
  service: string;
  spec: FormSpec;
  row?: Row;
  warn: boolean;
  autoApprove: boolean;
  onClose: () => void;
};

export const ActionDialog = ({
  service,
  spec,
  row,
  warn,
  autoApprove,
  onClose,
}: ActionDialogProps) => {
  const { mutate: prepare, isPending: isPreparing } = usePrepareAction(service);
  const { mutate: approve, isPending: isApproving } = useApprovePlan(service);
  const { mutate: reject } = useRejectPlan(service);
  const [run, setRun] = useState<PlanRun | null>(null);

  const submit = (values: Record<string, unknown>) => {
    const merged = {
      ...(row && spec.fromRow ? spec.fromRow(row) : {}),
      ...coerceValues(spec, values),
    };
    const input = spec.build ? spec.build(merged) : merged;
    prepare(
      { actionId: spec.actionId, input },
      {
        onSuccess: (bundle) => {
          if (autoApprove) {
            startApprove(newPlanRun(bundle));
          } else {
            setRun(newPlanRun(bundle));
          }
        },
      },
    );
  };

  const startApprove = (current: PlanRun) => {
    setRun({ ...current, phase: 'running' });
    approve(
      {
        bundleId: current.bundle.id,
        onEvent: (event, data) => {
          if (event === 'step') {
            setRun((r) => (r ? applyStep(r, data) : r));
          } else if (event === 'result') {
            setRun((r) => (r ? applyResult(r, data) : r));
          } else if (event === 'plan') {
            setRun(newPlanRun({ ...data.bundle, reason: data.reason }));
          }
        },
      },
      {
        onSettled: () => {
          setRun((r) =>
            r && r.phase === 'running' ? { ...r, phase: 'done' } : r,
          );
        },
      },
    );
  };

  const cancel = () => {
    if (run?.phase === 'pending') {
      reject(run.bundle.id);
    }
    onClose();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !isApproving) {
          cancel();
        }
      }}
    >
      <DialogContent className="max-h-[85vh] overflow-x-hidden overflow-y-auto sm:max-w-2xl [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>{spec.label}</DialogTitle>
          <DialogDescription>
            {autoApprove
              ? 'Local emulator account: the plan runs as soon as it is ready.'
              : 'The app looks up the current state and shows the exact commands before anything runs.'}
          </DialogDescription>
        </DialogHeader>
        {warn && (
          <p className="flex items-center gap-1 text-xs text-warning">
            <TriangleAlertIcon className="size-3" />
            The app couldn't confirm you have this permission. AWS will decide
            when it runs.
          </p>
        )}
        {!run && spec.fields.length > 0 && (
          <ActionForm spec={spec} isPreparing={isPreparing} onSubmit={submit} />
        )}
        {!run && spec.fields.length === 0 && (
          <Button onClick={() => submit({})} disabled={isPreparing}>
            {autoApprove ? 'Run' : 'Review plan'}
          </Button>
        )}
        {run && (
          <PlanCard
            run={run}
            isBusy={isApproving}
            onApprove={() => startApprove(run)}
            onReject={cancel}
          />
        )}
        {run?.phase === 'done' && (
          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
