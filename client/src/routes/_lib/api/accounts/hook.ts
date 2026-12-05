import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/components/hooks/use-toast';
import { useChatStore } from '@/routes/_lib/stores/chat-store';
import { useStatusStore } from '@/routes/_lib/stores/status-store';

import {
  activateAccount,
  addAccount,
  removeAccount,
  replaceAccountKeys,
  updateAccount,
} from './api';

export const useAddAccount = () => {
  const status = useStatusStore((s) => s.status);
  const mergeVault = useStatusStore((s) => s.mergeVault);
  const refresh = useStatusStore((s) => s.refresh);
  const { successToast, warningToast, errorToast } = useToast();

  return useMutation({
    mutationFn: addAccount,
    onSuccess: (data) => {
      if (status?.state === 'unlocked') {
        mergeVault(data);
      } else {
        refresh();
      }
      if (data.rootWarning) {
        warningToast('Account added. These are root account keys.');
      } else {
        successToast('Account added and verified');
      }
    },
    onError: (error) => {
      errorToast(error, 'Could not add the account');
    },
  });
};

export const useUpdateAccount = () => {
  const queryClient = useQueryClient();
  const mergeVault = useStatusStore((s) => s.mergeVault);
  const { successToast, errorToast } = useToast();

  return useMutation({
    mutationFn: updateAccount,
    onSuccess: (data) => {
      mergeVault(data);
      queryClient.invalidateQueries({ queryKey: ['permissions'] });
      queryClient.invalidateQueries({ queryKey: ['resources'] });
      successToast('Account updated');
    },
    onError: (error) => {
      errorToast(error, 'Could not update the account');
    },
  });
};

export const useReplaceAccountKeys = () => {
  const queryClient = useQueryClient();
  const mergeVault = useStatusStore((s) => s.mergeVault);
  const { successToast, errorToast } = useToast();

  return useMutation({
    mutationFn: replaceAccountKeys,
    onSuccess: (data) => {
      mergeVault(data);
      queryClient.invalidateQueries({ queryKey: ['permissions'] });
      queryClient.invalidateQueries({ queryKey: ['resources'] });
      successToast('Keys replaced and verified');
    },
    onError: (error) => {
      errorToast(error, 'Could not replace the keys');
    },
  });
};

export const useActivateAccount = () => {
  const queryClient = useQueryClient();
  const mergeVault = useStatusStore((s) => s.mergeVault);
  const clearChat = useChatStore((s) => s.clear);
  const { successToast, errorToast } = useToast();

  return useMutation({
    mutationFn: activateAccount,
    onSuccess: (data) => {
      queryClient.clear();
      clearChat();
      mergeVault(data);
      successToast(`Switched to ${data.accountName}`);
    },
    onError: (error) => {
      errorToast(error, 'Could not switch the account');
    },
  });
};

export const useRemoveAccount = () => {
  const queryClient = useQueryClient();
  const mergeVault = useStatusStore((s) => s.mergeVault);
  const clearChat = useChatStore((s) => s.clear);
  const { successToast, errorToast } = useToast();

  return useMutation({
    mutationFn: removeAccount,
    onSuccess: (data) => {
      queryClient.clear();
      clearChat();
      mergeVault(data);
      successToast('Account removed');
    },
    onError: (error) => {
      errorToast(error, 'Could not remove the account');
    },
  });
};
