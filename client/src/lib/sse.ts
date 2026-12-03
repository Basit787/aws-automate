import { ApiError } from "./api-error";

export type SseEvent = { event: string; data: unknown };

// biome-ignore lint/suspicious/noExplicitAny: SSE payloads differ per event
export type SseHandler = (event: string, data: any) => void;

export const parseSseChunk = (
	buffer: string,
): { events: SseEvent[]; rest: string } => {
	const events: SseEvent[] = [];
	const parts = buffer.split("\n\n");
	const rest = parts.pop() ?? "";
	for (const part of parts) {
		let event = "message";
		const data: string[] = [];
		for (const line of part.split("\n")) {
			if (line.startsWith("event:")) {
				event = line.slice(6).trim();
			} else if (line.startsWith("data:")) {
				data.push(line.slice(5).trimStart());
			}
		}
		if (!data.length) {
			continue;
		}
		let parsed: unknown = data.join("\n");
		try {
			parsed = JSON.parse(parsed as string);
		} catch {
			parsed = data.join("\n");
		}
		events.push({ event, data: parsed });
	}
	return { events, rest };
};

export const streamSse = async (
	path: string,
	body: unknown,
	onEvent: SseHandler,
): Promise<void> => {
	const response = await fetch(`/api${path}`, {
		method: "POST",
		credentials: "same-origin",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body ?? {}),
	});
	if (!response.ok || !response.body) {
		const errorBody = await response.json().catch(() => ({}));
		throw new ApiError(
			response.status,
			errorBody,
			errorBody.error ?? `Request failed (${response.status})`,
		);
	}
	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";
	for (;;) {
		const { value, done } = await reader.read();
		if (done) {
			break;
		}
		buffer += decoder.decode(value, { stream: true });
		const { events, rest } = parseSseChunk(buffer);
		buffer = rest;
		for (const e of events) {
			onEvent(e.event, e.data);
		}
	}
	for (const e of parseSseChunk(`${buffer}\n\n`).events) {
		onEvent(e.event, e.data);
	}
};
