import type { PrismaClient } from '@prisma/client';
import type { ChatMessage } from '../llm/llm.types.js';
import { type ConversationRecord, ConversationRepository, type ConversationSummary } from './conversation.repository.js';

export class PrismaConversationRepository extends ConversationRepository {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async create(title: string, accountId: string): Promise<ConversationRecord> {
    const row = await this.prisma.conversation.create({ data: { title, accountId, messages: [] } });
    return { id: row.id, accountId, title: row.title, messages: [], updatedAt: row.updatedAt };
  }

  async save(conversation: ConversationRecord): Promise<void> {
    await this.prisma.conversation.update({
      where: { id: conversation.id },
      data: { title: conversation.title, messages: conversation.messages as unknown as object[] },
    });
  }

  async get(id: string): Promise<ConversationRecord | null> {
    const row = await this.prisma.conversation.findUnique({ where: { id } });
    return row ? { id: row.id, accountId: row.accountId, title: row.title, messages: row.messages as unknown as ChatMessage[], updatedAt: row.updatedAt } : null;
  }

  async list(accountId: string): Promise<ConversationSummary[]> {
    return this.prisma.conversation.findMany({
      where: { accountId },
      select: { id: true, title: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 50,
    });
  }
}
