import Anthropic from '@anthropic-ai/sdk';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ActionsModule } from '../actions/actions.module.js';
import { PRISMA, type Prisma } from '../database/prisma.js';
import { PermissionsModule } from '../permissions/permissions.module.js';
import { ChatController } from './chat.controller.js';
import { ChatService } from './chat.service.js';
import { AnthropicLlmClient } from './llm/anthropic.client.js';
import { LlmClient } from './llm/llm.types.js';
import { OllamaLlmClient } from './llm/ollama.client.js';
import { ConversationRepository } from './repositories/conversation.repository.js';
import { MemoryConversationRepository } from './repositories/memory-conversation.repository.js';
import { PrismaConversationRepository } from './repositories/prisma-conversation.repository.js';

@Module({
  imports: [ActionsModule, PermissionsModule],
  controllers: [ChatController],
  providers: [
    {
      provide: LlmClient,
      inject: [ConfigService],
      useFactory: (config: ConfigService): LlmClient => {
        if (config.get<string>('LLM_PROVIDER') === 'ollama') {
          return new OllamaLlmClient(
            config.getOrThrow<string>('OLLAMA_URL'),
            config.getOrThrow<string>('OLLAMA_MODEL'),
            Number(config.get('OLLAMA_NUM_CTX') ?? 16384),
          );
        }
        const apiKey = config.get<string>('ANTHROPIC_API_KEY');
        return new AnthropicLlmClient(apiKey ? new Anthropic({ apiKey }) : null);
      },
    },
    {
      provide: ConversationRepository,
      inject: [PRISMA],
      useFactory: (prisma: Prisma): ConversationRepository =>
        prisma ? new PrismaConversationRepository(prisma) : new MemoryConversationRepository(),
    },
    ChatService,
  ],
})
export class ChatModule {}
