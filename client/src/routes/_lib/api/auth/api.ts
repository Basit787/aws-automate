import { toApiError } from "@/lib/api-error";
import { authClient } from "@/lib/auth-client";

export type SignInInput = {
	email: string;
	password: string;
};

export const signIn = async (input: SignInInput): Promise<void> => {
	try {
		const { error } = await authClient.signIn.email(input);
		if (error) {
			throw new Error(error.message ?? "Wrong email or password");
		}
	} catch (error) {
		throw toApiError(error, "Could not sign in");
	}
};

export const signOut = async (): Promise<void> => {
	try {
		await authClient.signOut();
	} catch (error) {
		throw toApiError(error, "Could not sign out");
	}
};
