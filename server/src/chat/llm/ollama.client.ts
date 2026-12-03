import { randomUUID } from 'node:crypto';
import { type ChatMessage, LlmClient, type LlmRequest, type LlmTurn, type ToolCall } from './llm.types.js';

type OllamaMessage = {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  tool_calls?: { function: { name: string; arguments: unknown } }[];
  tool_name?: string;
};

type OllamaChunk = {
  message?: { content?: string; tool_calls?: { function: { name: string; arguments: unknown } }[] };
  done?: boolean;
  done_reason?: string;
  error?: string;
};

export const toOllamaMessages = (system: string, messages: ChatMessage[]): OllamaMessage[] => [
  { role: 'system', content: system },
  ...messages.flatMap((m): OllamaMessage[] => {
    if (m.role === 'assistant') {
      return [
        {
          role: 'assistant',
          content: m.text,
          ...(m.toolCalls.length ? { tool_calls: m.toolCalls.map((c) => ({ function: { name: c.name, arguments: c.input } })) } : {}),
        },
      ];
    }
    return [
      ...(m.toolResults ?? []).map((r): OllamaMessage => ({ role: 'tool', tool_name: r.name, content: r.content })),
      ...(m.text ? [{ role: 'user' as const, content: m.text }] : []),
    ];
  }),
];

export class OllamaLlmClient extends LlmClient {
  readonly name = 'ollama';

  constructor(
    private readonly baseUrl: string,
    private readonly model: string,
    private readonly numCtx: number,
  ) {
    super();
  }

  notReadyReason(): string | null {
    return null;
  }

  async complete(request: LlmRequest, onText: (delta: string) => void): Promise<LlmTurn> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          stream: true,
          options: { num_ctx: this.numCtx },
          messages: toOllamaMessages(request.system, request.messages),
          tools: request.tools.map((t) => ({
            type: 'function',
            function: { name: t.name, description: t.description, parameters: t.inputSchema },
          })),
        }),
      });
    } catch {
      throw new Error(`Ollama is not reachable at ${this.baseUrl}`);
    }
    if (!res.ok || !res.body) {
      throw new Error(`Ollama returned ${res.status}: ${(await res.text().catch(() => '')).slice(0, 300)}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let text = '';
    let doneReason = '';
    const toolCalls: ToolCall[] = [];
    const handleLine = (line: string) => {
      if (!line.trim()) {
        return;
      }
      const chunk = JSON.parse(line) as OllamaChunk;
      if (chunk.error) {
        throw new Error(`Ollama: ${chunk.error}`);
      }
      if (chunk.message?.content) {
        text += chunk.message.content;
        onText(chunk.message.content);
      }
      for (const c of chunk.message?.tool_calls ?? []) {
        toolCalls.push({ id: `call_${randomUUID().slice(0, 8)}`, name: c.function.name, input: c.function.arguments });
      }
      if (chunk.done) {
        doneReason = chunk.done_reason ?? '';
      }
    };
    for (;;) {
      const { value, done } = await reader.read();
      if (done) {
        break;
      }
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      lines.forEach(handleLine);
    }
    handleLine(buffer);

    const stop = toolCalls.length ? 'tool_use' : doneReason === 'length' ? 'max_tokens' : 'end';
    return { text, toolCalls, stop };
  }
}
