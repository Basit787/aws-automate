import { toast } from "sonner";

import { toApiError } from "./api-error";

export const useToast = () => {
	const successToast = (message: string) => {
		toast.success(message);
	};
	const errorToast = (error: unknown, fallback: string) => {
		toast.error(toApiError(error, fallback).message);
	};
	const warningToast = (message: string) => {
		toast.warning(message);
	};
	const infoToast = (message: string) => {
		toast.info(message);
	};

	return { successToast, errorToast, warningToast, infoToast };
};
