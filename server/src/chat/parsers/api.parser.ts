import { getAction } from '../../actions/registry.js';
import type { ChatMessage } from '../llm/llm.types.js';
import type { ConversationRecord, ConversationSummary } from '../repositories/conversation.repository.js';

export type DisplayItem =
  | { kind: 'user'; text: string }
  | { kind: 'assistant'; text: string }
  | { kind: 'tool'; name: string; mutating: boolean };

export type ConversationDto = { id: string; title: string; items: DisplayItem[] };

export type ConversationSummaryDto = { id: string; title: string; updatedAt: string };

export const toDisplayItems = (messages: ChatMessage[]): DisplayItem[] =>
  messages.flatMap((m): DisplayItem[] => {
    if (m.role === 'user') {
      return m.text ? [{ kind: 'user', text: m.text }] : [];
    }
    return [
      ...(m.text ? [{ kind: 'assistant' as const, text: m.text }] : []),
      ...m.toolCalls.map((c) => ({ kind: 'tool' as const, name: c.name, mutating: !!getAction(c.name)?.mutating })),
    ];
  });

export const toConversationDto = (conversation: ConversationRecord): ConversationDto => ({
  id: conversation.id,
  title: conversation.title,
  items: toDisplayItems(conversation.messages),
});

export const toConversationSummaryDto = (s: ConversationSummary): ConversationSummaryDto => ({
  id: s.id,
  title: s.title,
  updatedAt: s.updatedAt.toISOString(),
});
