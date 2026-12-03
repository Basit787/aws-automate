import { api } from "@/lib/api-client";
import { toApiError } from "@/lib/api-error";
import { type SseHandler, streamSse } from "@/lib/sse";

export const streamChatMessage = async (
	text: string,
	onEvent: SseHandler,
): Promise<void> => {
	try {
		await streamSse("/chat/messages", { text }, onEvent);
	} catch (error) {
		throw toApiError(error, "Could not send the message");
	}
};

export const streamApproveChatPlan = async (
	bundleId: string,
	onEvent: SseHandler,
): Promise<void> => {
	try {
		await streamSse(`/chat/plans/${bundleId}/approve`, {}, onEvent);
	} catch (error) {
		throw toApiError(error, "Could not run the plan");
	}
};

export const streamRejectChatPlan = async (
	bundleId: string,
	note: string,
	onEvent: SseHandler,
): Promise<void> => {
	try {
		await streamSse(
			`/chat/plans/${bundleId}/reject`,
			{ note: note || undefined },
			onEvent,
		);
	} catch (error) {
		throw toApiError(error, "Could not reject the plan");
	}
};

export const resetChat = async (): Promise<{ ok: boolean }> => {
	try {
		const response = await api.client().post<{ ok: boolean }>("/chat/reset");
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not start a new chat");
	}
};

export type DisplayItem =
	| { kind: "user"; text: string }
	| { kind: "assistant"; text: string }
	| { kind: "tool"; name: string; mutating: boolean };

export type Conversation = { id: string; title: string; items: DisplayItem[] };

export type ConversationSummary = {
	id: string;
	title: string;
	updatedAt: string;
};

export const getCurrentConversation =
	async (): Promise<Conversation | null> => {
		try {
			const response = await api
				.client()
				.get<{ conversation: Conversation | null }>("/chat/current");
			return response.data.conversation;
		} catch (error) {
			throw toApiError(error, "Could not load the chat");
		}
	};

export const getConversations = async (): Promise<ConversationSummary[]> => {
	try {
		const response = await api
			.client()
			.get<ConversationSummary[]>("/chat/conversations");
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not load past chats");
	}
};

export const openConversation = async (id: string): Promise<Conversation> => {
	try {
		const response = await api
			.client()
			.post<Conversation>(`/chat/conversations/${id}/open`);
		return response.data;
	} catch (error) {
		throw toApiError(error, "Could not open the chat");
	}
};
