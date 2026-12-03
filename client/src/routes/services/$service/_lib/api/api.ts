import { api } from "@/lib/api-client";
import { toApiError } from "@/lib/api-error";
import type { Row } from "@/lib/forms";
import { type SseHandler, streamSse } from "@/lib/sse";
import type { Bundle } from "@/lib/types";

export type PrepareInput = { actionId: string; input: Record<string, unknown> };
export type ApproveInput = { bundleId: string; onEvent: SseHandler };

export const getResources = async (service: string): Promise<Row[]> => {
	try {
		const response = await api
			.client()
			.get<{ items: Row[] }>(`/services/${service}/resources`);
		return response.data.items;
	} catch (error) {
		throw toApiError(error, "Could not load the resources");
	}
};

export const prepareAction = async ({
	actionId,
	input,
}: PrepareInput): Promise<Bundle> => {
	try {
		const response = await api
			.client()
			.post<Bundle>(`/actions/${actionId}/prepare`, input);
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not prepare the plan");
	}
};

export const rejectPlan = async (
	bundleId: string,
): Promise<{ ok: boolean }> => {
	try {
		const response = await api
			.client()
			.post<{ ok: boolean }>(`/plans/${bundleId}/reject`);
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not reject the plan");
	}
};

export const approvePlan = async ({
	bundleId,
	onEvent,
}: ApproveInput): Promise<void> => {
	try {
		await streamSse(`/plans/${bundleId}/approve`, {}, onEvent);
	} catch (error) {
		throw toApiError(error, "Could not run the plan");
	}
};

export type TerminalResult = {
	status: "ok" | "error" | "needs_confirmation";
	kind: "read" | "write";
	command: string;
	accountName: string;
	exitCode?: number;
	output?: string;
};

export type RunCommandInput = {
	command: string;
	confirm?: boolean;
};

export const runTerminalCommand = async (
	input: RunCommandInput,
): Promise<TerminalResult> => {
	try {
		const response = await api
			.client()
			.post<TerminalResult>("/terminal/run", input);
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not run the command");
	}
};
