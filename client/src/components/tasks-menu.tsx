import { ListChecksIcon, Loader2Icon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { type PlanTask, useTaskStore } from '@/routes/_lib/stores/task-store';

const statusOf = (task: PlanTask) => {
  const { run } = task;
  const failed = run.results.find((r) => r.status === 'error');
  if (run.phase === 'running') {
    const total = run.bundle.items.reduce(
      (n, item) => n + item.plan.steps.length,
      0,
    );
    const done = Object.values(run.steps).filter(
      (s) => s.status === 'ok',
    ).length;
    return { text: `Running · step ${done + 1} of ${total}`, tone: '' };
  }
  if (run.phase === 'pending') {
    return {
      text: 'Something changed while it ran; run it again',
      tone: 'text-warning',
    };
  }
  if (failed) {
    return { text: failed.error ?? 'Failed', tone: 'text-destructive' };
  }
  return {
    text: run.results.at(-1)?.summary ?? 'Done',
    tone: 'text-success',
  };
};

export const TasksMenu = () => {
  const tasks = useTaskStore((s) => s.tasks);
  const clearFinished = useTaskStore((s) => s.clearFinished);

  const running = tasks.filter((t) => t.run.phase === 'running').length;

  if (!tasks.length) {
    return null;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          {running ? (
            <Loader2Icon className="animate-spin" />
          ) : (
            <ListChecksIcon />
          )}
          {running ? `${running} running` : 'Tasks'}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Background tasks</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {tasks.map((task) => {
          const status = statusOf(task);
          return (
            <div key={task.id} className="space-y-0.5 px-2 py-1.5 text-sm">
              <div className="truncate font-medium">{task.title}</div>
              <div
                className={`line-clamp-2 text-xs break-words text-muted-foreground ${status.tone}`}
              >
                {status.text}
              </div>
            </div>
          );
        })}
        {tasks.length > running && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={clearFinished}>
              Clear finished
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
