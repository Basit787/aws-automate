import { toast } from 'sonner';
import { create } from 'zustand';

import { toApiError } from '@/lib/api-error';

type ToastState = {
  successToast: (message: string) => void;
  errorToast: (error: unknown, fallback: string) => void;
  warningToast: (message: string) => void;
  infoToast: (message: string) => void;
};

export const useToastStore = create<ToastState>(() => ({
  successToast: (message) => {
    toast.success(message);
  },
  errorToast: (error, fallback) => {
    toast.error(toApiError(error, fallback).message);
  },
  warningToast: (message) => {
    toast.warning(message);
  },
  infoToast: (message) => {
    toast.info(message);
  },
}));
