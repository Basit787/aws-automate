import { api } from "@/lib/api-client";
import { toApiError } from "@/lib/api-error";
import type { Status } from "@/lib/types";

export const getStatus = async (): Promise<Status> => {
	try {
		const response = await api.client().get<Status>("/status");
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not reach the local server");
	}
};

export const lock = async (): Promise<Status> => {
	try {
		const response = await api.client().post<Status>("/lock");
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not lock");
	}
};
