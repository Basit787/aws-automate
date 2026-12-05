import { create } from 'zustand';

import type { AccountView } from '@/types';

export type AccountDialogKind = 'view' | 'edit' | 'keys' | 'remove';

type AccountDialogState = {
  dialog: { kind: AccountDialogKind; account: AccountView } | null;
  open: (kind: AccountDialogKind, account: AccountView) => void;
  close: () => void;
};

export const useAccountDialogStore = create<AccountDialogState>((set) => ({
  dialog: null,
  open: (kind, account) => {
    set({ dialog: { kind, account } });
  },
  close: () => {
    set({ dialog: null });
  },
}));
