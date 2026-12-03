import { api } from "@/lib/api-client";
import { toApiError } from "@/lib/api-error";
import type { Status } from "@/lib/types";

export type ChangePasswordInput = { oldPassword: string; newPassword: string };

export const changePassword = async (
	input: ChangePasswordInput,
): Promise<{ ok: boolean }> => {
	try {
		const response = await api
			.client()
			.put<{ ok: boolean }>("/settings/password", input);
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not change the master password");
	}
};

export const deleteVault = async (): Promise<Status> => {
	try {
		const response = await api.client().delete<Status>("/vault");
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not delete the stored keys");
	}
};
