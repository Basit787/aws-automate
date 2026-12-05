import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/components/hooks/use-toast';
import { lock } from '@/routes/_lib/api/status/api';
import { useStatusStore } from '@/routes/_lib/stores/status-store';

export const useLock = () => {
  const queryClient = useQueryClient();
  const setStatus = useStatusStore((s) => s.setStatus);
  const { errorToast } = useToast();

  return useMutation({
    mutationFn: lock,
    onSuccess: (status) => {
      queryClient.clear();
      setStatus(status);
    },
    onError: (error) => {
      errorToast(error, 'Could not lock');
    },
  });
};
