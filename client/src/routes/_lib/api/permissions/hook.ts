import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/components/hooks/use-toast';
import {
  getPermissions,
  refreshPermissions,
} from '@/routes/_lib/api/permissions/api';

export const usePermissions = () => {
  return useQuery({
    queryKey: ['permissions'],
    queryFn: getPermissions,
    staleTime: 60_000,
  });
};

export const useRefreshPermissions = () => {
  const queryClient = useQueryClient();
  const { successToast, errorToast } = useToast();

  return useMutation({
    mutationFn: refreshPermissions,
    onSuccess: (data) => {
      queryClient.setQueryData(['permissions'], data);
      successToast('Permissions refreshed');
    },
    onError: (error) => {
      errorToast(error, 'Could not refresh your permissions');
    },
  });
};
