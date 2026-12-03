export type ToolSpec = { name: string; description: string; inputSchema: Record<string, unknown> };

export type ToolCall = { id: string; name: string; input: unknown };

export type ToolResultMessage = { toolCallId: string; name: string; content: string; isError: boolean };

export type ChatMessage =
  | { role: 'user'; text?: string; toolResults?: ToolResultMessage[] }
  | { role: 'assistant'; text: string; toolCalls: ToolCall[]; raw?: unknown };

export type LlmStop = 'end' | 'tool_use' | 'refusal' | 'max_tokens' | 'pause';

export type LlmTurn = { text: string; toolCalls: ToolCall[]; stop: LlmStop; raw?: unknown };

export type LlmRequest = { system: string; messages: ChatMessage[]; tools: ToolSpec[] };

export abstract class LlmClient {
  abstract readonly name: string;
  abstract notReadyReason(): string | null;
  abstract complete(request: LlmRequest, onText: (delta: string) => void): Promise<LlmTurn>;
}
