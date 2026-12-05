import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/components/hooks/use-toast';
import { useStatusStore } from '@/routes/_lib/stores/status-store';

import { signIn } from './api';

export const useSignIn = () => {
  const queryClient = useQueryClient();
  const refresh = useStatusStore((s) => s.refresh);
  const { errorToast } = useToast();

  return useMutation({
    mutationFn: signIn,
    onSuccess: () => {
      queryClient.clear();
      refresh();
    },
    onError: (error) => {
      errorToast(error, 'Could not sign in');
    },
  });
};
