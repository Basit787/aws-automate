import { create } from 'zustand';
import { getStatus } from '@/routes/_lib/api/status/api';
import type { Status, VaultState } from '@/types';

type StatusState = {
  status: Status | null;
  setStatus: (status: Status) => void;
  mergeVault: (vault: VaultState) => void;
  refresh: () => Promise<void>;
};

export const useStatusStore = create<StatusState>((set) => ({
  status: null,
  setStatus: (status) => {
    set({ status });
  },
  mergeVault: (vault) => {
    set((s) =>
      s.status?.state === 'unlocked'
        ? { status: { ...s.status, ...vault } }
        : s,
    );
  },
  refresh: async () => {
    try {
      set({ status: await getStatus() });
    } catch {
      set((s) => ({ status: s.status }));
    }
  },
}));
