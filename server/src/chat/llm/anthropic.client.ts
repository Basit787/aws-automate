import type Anthropic from '@anthropic-ai/sdk';
import { cleanSchema } from './clean-schema.js';
import { type ChatMessage, LlmClient, type LlmRequest, type LlmStop, type LlmTurn } from './llm.types.js';

export const ANTHROPIC_MODEL = 'claude-opus-5-5';

type MessageParam = Anthropic.Beta.Messages.BetaMessageParam;
type AnthropicLike = { beta: { messages: { stream: Anthropic['beta']['messages']['stream'] } } };

const STOPS: Record<string, LlmStop> = {
  end_turn: 'end',
  stop_sequence: 'end',
  tool_use: 'tool_use',
  refusal: 'refusal',
  max_tokens: 'max_tokens',
  pause_turn: 'pause',
};

export const toAnthropicMessages = (messages: ChatMessage[]): MessageParam[] =>
  messages.map((m) => {
    if (m.role === 'assistant') {
      if (m.raw) {
        return { role: 'assistant', content: m.raw } as MessageParam;
      }
      return {
        role: 'assistant',
        content: [
          ...(m.text ? [{ type: 'text' as const, text: m.text }] : []),
          ...m.toolCalls.map((c) => ({ type: 'tool_use' as const, id: c.id, name: c.name, input: c.input })),
        ],
      };
    }
    if (!m.toolResults?.length) {
      return { role: 'user', content: m.text ?? '' };
    }
    return {
      role: 'user',
      content: [
        ...m.toolResults.map((r) => ({
          type: 'tool_result' as const,
          tool_use_id: r.toolCallId,
          content: r.content,
          is_error: r.isError || undefined,
        })),
        ...(m.text ? [{ type: 'text' as const, text: m.text }] : []),
      ],
    };
  });

export class AnthropicLlmClient extends LlmClient {
  readonly name = 'anthropic';

  constructor(private readonly client: AnthropicLike | null) {
    super();
  }

  notReadyReason(): string | null {
    return this.client ? null : 'ANTHROPIC_API_KEY is not set in server/.env';
  }

  async complete(request: LlmRequest, onText: (delta: string) => void): Promise<LlmTurn> {
    const stream = this.client!.beta.messages.stream({
      model: ANTHROPIC_MODEL,
      max_tokens: 64000,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'medium' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: request.system,
      tools: request.tools.map((t) => ({
        name: t.name,
        description: t.description,
        input_schema: cleanSchema(t.inputSchema) as Anthropic.Beta.Messages.BetaTool.InputSchema,
        strict: true,
      })),
      tool_choice: { type: 'auto' },
      messages: toAnthropicMessages(request.messages),
    });
    stream.on('text', (delta: string) => onText(delta));
    const msg = await stream.finalMessage();
    const text = msg.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('');
    const toolCalls = msg.content.flatMap((b) => (b.type === 'tool_use' ? [{ id: b.id, name: b.name, input: b.input }] : []));
    return { text, toolCalls, stop: STOPS[msg.stop_reason ?? 'end_turn'] ?? 'end', raw: msg.content };
  }
}
