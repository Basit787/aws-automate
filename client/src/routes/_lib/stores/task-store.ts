import { create } from 'zustand';

import type { PlanRun } from '@/lib/plan-run';

export type PlanTask = {
  id: string;
  title: string;
  run: PlanRun;
  background: boolean;
};

type TaskState = {
  tasks: PlanTask[];
  start: (task: PlanTask) => void;
  update: (id: string, change: (run: PlanRun) => PlanRun) => void;
  moveToBackground: (id: string) => void;
  finish: (id: string) => PlanTask | undefined;
  remove: (id: string) => void;
  clearFinished: () => void;
};

export const useTaskStore = create<TaskState>((set, get) => ({
  tasks: [],
  start: (task) => {
    set((s) => ({ tasks: [task, ...s.tasks.filter((t) => t.id !== task.id)] }));
  },
  update: (id, change) => {
    set((s) => ({
      tasks: s.tasks.map((t) =>
        t.id === id ? { ...t, run: change(t.run) } : t,
      ),
    }));
  },
  moveToBackground: (id) => {
    set((s) => ({
      tasks: s.tasks.map((t) => (t.id === id ? { ...t, background: true } : t)),
    }));
  },
  finish: (id) => {
    set((s) => ({
      tasks: s.tasks.map((t) =>
        t.id === id && t.run.phase === 'running'
          ? { ...t, run: { ...t.run, phase: 'done' } }
          : t,
      ),
    }));
    return get().tasks.find((t) => t.id === id);
  },
  remove: (id) => {
    set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }));
  },
  clearFinished: () => {
    set((s) => ({ tasks: s.tasks.filter((t) => t.run.phase === 'running') }));
  },
}));
