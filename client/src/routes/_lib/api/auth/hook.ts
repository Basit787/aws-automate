import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/components/hooks/use-toast';
import { useChatStore } from '@/routes/_lib/stores/chat-store';
import { useStatusStore } from '@/routes/_lib/stores/status-store';

import { signOut } from './api';

export const useSignOut = () => {
  const queryClient = useQueryClient();
  const refresh = useStatusStore((s) => s.refresh);
  const clearChat = useChatStore((s) => s.clear);
  const { errorToast } = useToast();

  return useMutation({
    mutationFn: signOut,
    onSuccess: () => {
      queryClient.clear();
      clearChat();
      refresh();
    },
    onError: (error) => {
      errorToast(error, 'Could not sign out');
    },
  });
};
