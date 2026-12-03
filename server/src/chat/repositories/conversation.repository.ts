import type { ChatMessage } from '../llm/llm.types.js';

export type ConversationRecord = {
  id: string;
  accountId: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: Date;
};

export type ConversationSummary = {
  id: string;
  title: string;
  updatedAt: Date;
};

export abstract class ConversationRepository {
  abstract create(title: string, accountId: string): Promise<ConversationRecord>;
  abstract save(conversation: ConversationRecord): Promise<void>;
  abstract get(id: string): Promise<ConversationRecord | null>;
  abstract list(accountId: string): Promise<ConversationSummary[]>;
}
