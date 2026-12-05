import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useToast } from '@/components/hooks/use-toast';

import {
  approvePlan,
  getResources,
  listS3Objects,
  prepareAction,
  rejectPlan,
  runTerminalCommand,
  stageUpload,
} from './api';

export const useResources = (service: string) => {
  return useQuery({
    queryKey: ['resources', service],
    queryFn: () => getResources(service),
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
  const { errorToast } = useToast();

  return useMutation({
    mutationFn: approvePlan,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['resources', service] });
      queryClient.invalidateQueries({ queryKey: ['s3-objects'] });
    },
    onError: (error) => {
      errorToast(error, 'Could not run the plan');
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
