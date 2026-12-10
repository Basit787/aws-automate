import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/components/hooks/use-toast';
import { useTaskStore } from '@/routes/_lib/stores/task-store';

import {
  approvePlan,
  getResources,
  getRoleOptions,
  listS3Objects,
  prepareAction,
  rejectPlan,
  runInstanceCommand,
  runTerminalCommand,
  stageUpload,
} from './api';

export const useResources = (service: string) => {
  return useQuery({
    queryKey: ['resources', service],
    queryFn: () => getResources(service),
  });
};

export const useRoleOptions = (
  trustedService: string | undefined,
  enabled: boolean,
) => {
  return useQuery({
    queryKey: ['role-options', trustedService ?? 'any'],
    queryFn: () => getRoleOptions(trustedService),
    enabled,
  });
};

export const usePrepareAction = (service: string) => {
  const queryClient = useQueryClient();
  const { errorToast } = useToast();

  return useMutation({
    mutationFn: prepareAction,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources', service] });
    },
    onError: (error) => {
      errorToast(error, 'Could not prepare the plan');
    },
  });
};

export const useApprovePlan = (service: string) => {
  const queryClient = useQueryClient();
  const finishTask = useTaskStore((s) => s.finish);
  const { successToast, errorToast, warningToast } = useToast();

  return useMutation({
    mutationFn: approvePlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources', service] });
      queryClient.invalidateQueries({ queryKey: ['s3-objects'] });
    },
    onError: (error) => {
      errorToast(error, 'Could not run the plan');
    },
    onSettled: (_data, error, input) => {
      const task = finishTask(input.bundleId);
      if (!task?.background || error) {
        return;
      }
      if (task.run.phase === 'pending') {
        warningToast(`${task.title}: something changed, run it again`);
      } else if (task.run.results.some((r) => r.status === 'error')) {
        warningToast(`${task.title} failed`);
      } else {
        successToast(`${task.title} finished`);
      }
    },
  });
};

export const useRejectPlan = (service: string) => {
  const queryClient = useQueryClient();
  const { errorToast } = useToast();

  return useMutation({
    mutationFn: rejectPlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources', service] });
    },
    onError: (error) => {
      errorToast(error, 'Could not reject the plan');
    },
  });
};

export const useRunTerminalCommand = (service: string) => {
  const queryClient = useQueryClient();
  const { errorToast } = useToast();

  return useMutation({
    mutationFn: runTerminalCommand,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources', service] });
    },
    onError: (error) => {
      errorToast(error, 'Could not run the command');
    },
  });
};

export const useRunInstanceCommand = (service: string) => {
  const queryClient = useQueryClient();
  const { errorToast } = useToast();

  return useMutation({
    mutationFn: runInstanceCommand,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources', service] });
    },
    onError: (error) => {
      errorToast(error, 'Could not run the command on the instance');
    },
  });
};

export const useS3Objects = (bucket: string, prefix: string) => {
  return useQuery({
    queryKey: ['s3-objects', bucket, prefix],
    queryFn: () => listS3Objects({ bucket, prefix }),
  });
};

export const useStageUpload = () => {
  const queryClient = useQueryClient();
  const { errorToast } = useToast();

  return useMutation({
    mutationFn: stageUpload,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['s3-objects'] });
    },
    onError: (error) => {
      errorToast(error, 'Could not upload the file');
    },
  });
};
