import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/components/hooks/use-toast';
import { useStatusStore } from '@/routes/_lib/stores/status-store';

import { changePassword, deleteVault } from './api';

export const useChangePassword = () => {
  const { successToast, errorToast } = useToast();

  return useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      successToast('Master password changed');
    },
    onError: (error) => {
      errorToast(error, 'Could not change the master password');
    },
  });
};

export const useDeleteVault = () => {
  const queryClient = useQueryClient();
  const setStatus = useStatusStore((s) => s.setStatus);
  const { successToast, errorToast } = useToast();

  return useMutation({
    mutationFn: deleteVault,
    onSuccess: (data) => {
      queryClient.clear();
      setStatus(data);
      successToast('Stored keys deleted');
    },
    onError: (error) => {
      errorToast(error, 'Could not delete the stored keys');
    },
  });
};
