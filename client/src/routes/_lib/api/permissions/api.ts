import { api } from "@/lib/api-client";
import { toApiError } from "@/lib/api-error";
import type { Catalog, PermissionMap } from "@/lib/types";

export type PermissionsResponse = { map: PermissionMap; catalog: Catalog };

export const getPermissions = async (): Promise<PermissionsResponse> => {
	try {
		const response = await api
			.client()
			.get<PermissionsResponse>("/permissions");
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not check your permissions");
	}
};

export const refreshPermissions = async (): Promise<PermissionsResponse> => {
	try {
		const response = await api
			.client()
			.post<PermissionsResponse>("/permissions/refresh");
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not refresh your permissions");
	}
};
