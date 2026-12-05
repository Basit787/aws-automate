import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/components/hooks/use-toast';
import { useStatusStore } from '@/routes/_lib/stores/status-store';

import { setup } from './api';

export const useSetup = () => {
  const queryClient = useQueryClient();
  const setStatus = useStatusStore((s) => s.setStatus);
  const { successToast, errorToast } = useToast();

  return useMutation({
    mutationFn: setup,
    onSuccess: (status) => {
      queryClient.clear();
      setStatus(status);
      successToast('Account created');
    },
    onError: (error) => {
      errorToast(error, 'Could not create your login');
    },
  });
};
