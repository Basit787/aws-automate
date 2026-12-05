import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/components/hooks/use-toast';
import {
  getConversations,
  getCurrentConversation,
  openConversation,
  resetChat,
} from '@/routes/_lib/api/chat/api';
import { useChatStore } from '@/routes/_lib/stores/chat-store';

export const useCurrentConversation = () => {
  return useQuery({
    queryKey: ['chat-current'],
    queryFn: getCurrentConversation,
    staleTime: Number.POSITIVE_INFINITY,
  });
};

export const useConversations = () => {
  return useQuery({
    queryKey: ['chat-conversations'],
    queryFn: getConversations,
  });
};

export const useOpenConversation = () => {
  const load = useChatStore((s) => s.load);
  const { errorToast } = useToast();

  return useMutation({
    mutationFn: openConversation,
    onSuccess: (conversation) => {
      load(conversation.items);
    },
    onError: (error) => {
      errorToast(error, 'Could not open the chat');
    },
  });
};

export const useResetChat = () => {
  const queryClient = useQueryClient();
  const clear = useChatStore((s) => s.clear);
  const { errorToast } = useToast();

  return useMutation({
    mutationFn: resetChat,
    onSuccess: () => {
      clear();
      queryClient.invalidateQueries({ queryKey: ['chat-conversations'] });
    },
    onError: (error) => {
      errorToast(error, 'Could not start a new chat');
    },
  });
};
