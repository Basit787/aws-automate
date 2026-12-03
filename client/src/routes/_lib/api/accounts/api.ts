import { api } from "@/lib/api-client";
import { toApiError } from "@/lib/api-error";
import type { VaultState } from "@/lib/types";

export type AddAccountInput = {
	name: string;
	accessKeyId: string;
	secretAccessKey: string;
	region: string;
	endpointUrl?: string;
};

export type UpdateAccountInput = {
	id: string;
	name?: string;
	region?: string;
	endpointUrl?: string;
};

export type ReplaceKeysInput = {
	id: string;
	accessKeyId: string;
	secretAccessKey: string;
};

export const addAccount = async (
	input: AddAccountInput,
): Promise<VaultState> => {
	try {
		const response = await api.client().post<VaultState>("/accounts", input);
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not add the account");
	}
};

export const updateAccount = async ({
	id,
	...input
}: UpdateAccountInput): Promise<VaultState> => {
	try {
		const response = await api
			.client()
			.patch<VaultState>(`/accounts/${id}`, input);
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not update the account");
	}
};

export const replaceAccountKeys = async ({
	id,
	...input
}: ReplaceKeysInput): Promise<VaultState> => {
	try {
		const response = await api
			.client()
			.put<VaultState>(`/accounts/${id}/keys`, input);
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not replace the keys");
	}
};

export const activateAccount = async (id: string): Promise<VaultState> => {
	try {
		const response = await api
			.client()
			.post<VaultState>(`/accounts/${id}/activate`);
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not switch the account");
	}
};

export const removeAccount = async (id: string): Promise<VaultState> => {
	try {
		const response = await api.client().delete<VaultState>(`/accounts/${id}`);
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not remove the account");
	}
};
