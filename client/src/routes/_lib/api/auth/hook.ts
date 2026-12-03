import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useToast } from "@/lib/use-toast";
import { useChatStore } from "@/routes/_lib/stores/chat-store";
import { useStatusStore } from "@/routes/_lib/stores/status-store";

import { signIn, signOut } from "./api";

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
			errorToast(error, "Could not sign in");
		},
	});
};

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
			errorToast(error, "Could not sign out");
		},
	});
};
