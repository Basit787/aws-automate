import axios from "axios";

import { useStatusStore } from "@/routes/_lib/stores/status-store";

export const api = {
	client: () => {
		const instance = axios.create({
			baseURL: "/api",
			withCredentials: true,
			headers: { "Content-Type": "application/json" },
		});
		instance.interceptors.response.use(undefined, (error) => {
			if (
				error.response?.status === 401 &&
				!String(error.config?.url).startsWith("/unlock")
			) {
				useStatusStore.getState().refresh();
			}
			return Promise.reject(error);
		});
		return instance;
	},
};
