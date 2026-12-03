import { api } from "@/lib/api-client";
import { toApiError } from "@/lib/api-error";
import type { Status } from "@/lib/types";

export const unlock = async (password: string): Promise<Status> => {
	try {
		const response = await api.client().post<Status>("/unlock", { password });
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not unlock");
	}
};
