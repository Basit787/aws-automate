import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useToast } from "@/lib/use-toast";

import {
	approvePlan,
	getResources,
	prepareAction,
	rejectPlan,
	runTerminalCommand,
} from "./api";

export const useResources = (service: string) => {
	return useQuery({
		queryKey: ["resources", service],
		queryFn: () => getResources(service),
	});
};

export const usePrepareAction = () => {
	const { errorToast } = useToast();

	return useMutation({
		mutationFn: prepareAction,
		onError: (error) => {
			errorToast(error, "Could not prepare the plan");
		},
	});
};

export const useApprovePlan = (service: string) => {
	const queryClient = useQueryClient();
	const { errorToast } = useToast();

	return useMutation({
		mutationFn: approvePlan,
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["resources", service] });
		},
		onError: (error) => {
			errorToast(error, "Could not run the plan");
		},
	});
};

export const useRejectPlan = () => {
	const { errorToast } = useToast();

	return useMutation({
		mutationFn: rejectPlan,
		onError: (error) => {
			errorToast(error, "Could not reject the plan");
		},
	});
};

export const useRunTerminalCommand = (service: string) => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: runTerminalCommand,
		onSuccess: (result) => {
			if (result.kind === "write" && result.status === "ok") {
				queryClient.invalidateQueries({ queryKey: ["resources", service] });
			}
		},
	});
};
