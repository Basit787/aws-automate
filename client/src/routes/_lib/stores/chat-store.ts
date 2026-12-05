import { create } from 'zustand';
import {
  applyResult,
  applyStep,
  newPlanRun,
  type PlanRun,
} from '@/lib/plan-run';
import type { SseHandler } from '@/lib/sse';
import {
  type DisplayItem,
  streamApproveChatPlan,
  streamChatMessage,
  streamRejectChatPlan,
} from '@/routes/_lib/api/chat/api';

export type ChatItem =
  | { id: number; kind: 'user'; text: string }
  | { id: number; kind: 'assistant'; text: string }
  | { id: number; kind: 'tool'; name: string; mutating: boolean }
  | { id: number; kind: 'error'; text: string }
  | { id: number; kind: 'plan'; run: PlanRun };

type NewItem =
  | { kind: 'user'; text: string }
  | { kind: 'assistant'; text: string }
  | { kind: 'tool'; name: string; mutating: boolean }
  | { kind: 'error'; text: string }
  | { kind: 'plan'; run: PlanRun };

type ChatState = {
  items: ChatItem[];
  streaming: boolean;
  send: (text: string) => Promise<void>;
  approve: (run: PlanRun) => Promise<void>;
  reject: (run: PlanRun, note: string) => Promise<void>;
  clear: () => void;
  load: (items: DisplayItem[]) => void;
};

let nextId = 1;

export const useChatStore = create<ChatState>((set, get) => {
  const add = (item: NewItem) => {
    set((s) => ({
      items: [...s.items, { ...item, id: nextId++ } as ChatItem],
    }));
  };

  const updatePlan = (bundleId: string, fn: (run: PlanRun) => PlanRun) => {
    set((s) => ({
      items: s.items.map((it) =>
        it.kind === 'plan' && it.run.bundle.id === bundleId
          ? { ...it, run: fn(it.run) }
          : it,
      ),
    }));
  };

  const handle: SseHandler = (event, data) => {
    if (event === 'text') {
      set((s) => {
        const last = s.items[s.items.length - 1];
        if (last?.kind === 'assistant') {
          return {
            items: [
              ...s.items.slice(0, -1),
              { ...last, text: last.text + data.delta },
            ],
          };
        }
        return {
          items: [
            ...s.items,
            { id: nextId++, kind: 'assistant', text: data.delta },
          ],
        };
      });
    } else if (event === 'tool') {
      add({ kind: 'tool', name: data.name, mutating: data.mutating });
    } else if (event === 'plan') {
      set((s) => ({
        items: s.items.map((it) =>
          it.kind === 'plan' && it.run.phase === 'running'
            ? { ...it, run: { ...it.run, phase: 'superseded' } }
            : it,
        ),
      }));
      add({
        kind: 'plan',
        run: newPlanRun({
          id: data.id,
          items: data.items,
          reason: data.reason,
        }),
      });
    } else if (event === 'step') {
      updatePlan(data.bundleId, (r) => applyStep(r, data));
    } else if (event === 'result') {
      updatePlan(data.bundleId, (r) => applyResult(r, data));
    } else if (event === 'skipped') {
      updatePlan(data.bundleId, (r) => ({ ...r, phase: 'skipped' }));
    } else if (event === 'error') {
      add({ kind: 'error', text: data.error });
    }
  };

  const run = async (stream: () => Promise<void>) => {
    set({ streaming: true });
    try {
      await stream();
    } catch (error) {
      add({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Something went wrong',
      });
    } finally {
      set({ streaming: false });
    }
  };

  return {
    items: [],
    streaming: false,
    send: async (text) => {
      if (get().streaming) {
        return;
      }
      add({ kind: 'user', text });
      await run(() => streamChatMessage(text, handle));
    },
    approve: async (planRun) => {
      updatePlan(planRun.bundle.id, (r) => ({ ...r, phase: 'running' }));
      await run(() => streamApproveChatPlan(planRun.bundle.id, handle));
      updatePlan(planRun.bundle.id, (r) =>
        r.phase === 'running' ? { ...r, phase: 'done' } : r,
      );
    },
    reject: async (planRun, note) => {
      updatePlan(planRun.bundle.id, (r) => ({ ...r, phase: 'rejected' }));
      await run(() => streamRejectChatPlan(planRun.bundle.id, note, handle));
    },
    clear: () => {
      set({ items: [] });
    },
    load: (items) => {
      set({
        items: items.map((item) => ({ ...item, id: nextId++ }) as ChatItem),
      });
    },
  };
});
