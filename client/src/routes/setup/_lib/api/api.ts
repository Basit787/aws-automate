import { api } from "@/lib/api-client";
import { toApiError } from "@/lib/api-error";
import type { Status } from "@/lib/types";

export type SetupInput = {
	name: string;
	email: string;
	password: string;
};

export const setup = async (input: SetupInput): Promise<Status> => {
	try {
		const response = await api.client().post<Status>("/setup", input);
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not create your login");
	}
};
