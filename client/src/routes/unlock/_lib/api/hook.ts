import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/components/hooks/use-toast';
import { useStatusStore } from '@/routes/_lib/stores/status-store';

import { unlock } from './api';

export const useUnlock = () => {
  const queryClient = useQueryClient();
  const setStatus = useStatusStore((s) => s.setStatus);
  const { errorToast } = useToast();

  return useMutation({
    mutationFn: unlock,
    onSuccess: (status) => {
      queryClient.clear();
      setStatus(status);
    },
    onError: (error) => {
      errorToast(error, 'Could not unlock');
    },
  });
};
