import { useToastStore } from '@/routes/_lib/stores/toast-store';

export const useToast = () => {
  const successToast = useToastStore((s) => s.successToast);
  const errorToast = useToastStore((s) => s.errorToast);
  const warningToast = useToastStore((s) => s.warningToast);
  const infoToast = useToastStore((s) => s.infoToast);

  return { successToast, errorToast, warningToast, infoToast };
};
