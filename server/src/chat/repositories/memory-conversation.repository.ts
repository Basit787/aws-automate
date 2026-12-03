import { randomUUID } from 'node:crypto';
import { type ConversationRecord, ConversationRepository, type ConversationSummary } from './conversation.repository.js';

export class MemoryConversationRepository extends ConversationRepository {
  private readonly rows = new Map<string, ConversationRecord>();

  async create(title: string, accountId: string): Promise<ConversationRecord> {
    const row = { id: randomUUID(), accountId, title, messages: [], updatedAt: new Date() };
    this.rows.set(row.id, row);
    return row;
  }

  async save(conversation: ConversationRecord): Promise<void> {
    this.rows.set(conversation.id, { ...conversation, updatedAt: new Date() });
  }

  async get(id: string): Promise<ConversationRecord | null> {
    return this.rows.get(id) ?? null;
  }

  async list(accountId: string): Promise<ConversationSummary[]> {
    return [...this.rows.values()]
      .filter((r) => r.accountId === accountId)
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map(({ id, title, updatedAt }) => ({ id, title, updatedAt }));
  }
}
