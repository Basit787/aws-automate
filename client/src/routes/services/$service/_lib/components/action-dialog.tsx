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
import { useTaskStore } from '@/routes/_lib/stores/task-store';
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
  const [taskId, setTaskId] = useState<string | null>(null);
  const task = useTaskStore((s) => s.tasks.find((t) => t.id === taskId));
  const startTask = useTaskStore((s) => s.start);
  const updateTask = useTaskStore((s) => s.update);
  const moveToBackground = useTaskStore((s) => s.moveToBackground);
  const removeTask = useTaskStore((s) => s.remove);

  const current = task?.run ?? run;

  const submit = (
    values: Record<string, unknown>,
    extras: Record<string, unknown> = {},
  ) => {
    const merged = {
      ...(row && spec.fromRow ? spec.fromRow(row) : {}),
      ...coerceValues(spec, values),
      ...extras,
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

  const startApprove = (pending: PlanRun) => {
    const id = pending.bundle.id;
    if (taskId) {
      removeTask(taskId);
    }
    startTask({
      id,
      title: spec.label,
      run: { ...pending, phase: 'running' },
      background: false,
    });
    setTaskId(id);
    approve({
      bundleId: id,
      onEvent: (event, data) => {
        if (event === 'step') {
          updateTask(id, (r) => applyStep(r, data));
        } else if (event === 'result') {
          updateTask(id, (r) => applyResult(r, data));
        } else if (event === 'plan') {
          updateTask(id, () =>
            newPlanRun({ ...data.bundle, reason: data.reason }),
          );
        }
      },
    });
  };

  const close = () => {
    if (taskId && current?.phase === 'running') {
      moveToBackground(taskId);
    } else {
      if (current?.phase === 'pending') {
        reject(current.bundle.id);
      }
      if (taskId) {
        removeTask(taskId);
      }
    }
    onClose();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          close();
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
        {!current && spec.fields.length > 0 && (
          <ActionForm spec={spec} isPreparing={isPreparing} onSubmit={submit} />
        )}
        {!current && spec.fields.length === 0 && (
          <Button onClick={() => submit({})} disabled={isPreparing}>
            {autoApprove ? 'Run' : 'Review plan'}
          </Button>
        )}
        {current && (
          <PlanCard
            run={current}
            isBusy={isApproving}
            onApprove={() => startApprove(current)}
            onReject={close}
          />
        )}
        {current?.phase === 'running' && (
          <div className="flex items-center justify-end gap-2">
            <span className="text-xs text-muted-foreground">
              Keeps running under Tasks in the top bar
            </span>
            <Button variant="outline" onClick={close}>
              Run in background
            </Button>
          </div>
        )}
        {current?.phase === 'done' && (
          <div className="flex justify-end">
            <Button variant="outline" onClick={close}>
              Close
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
