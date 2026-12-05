import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpException,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { toHttpException } from '../common/http/to-http-exception.js';
import { openSse } from '../common/sse/sse.js';
import { type ChatEmit, ChatService } from './chat.service.js';
import { RejectPlanDto } from './dto/reject-plan.dto.js';
import { SendMessageDto } from './dto/send-message.dto.js';
import type {
  ConversationDto,
  ConversationSummaryDto,
} from './parsers/api.parser.js';

@ApiTags('chat')
@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  private async stream(
    res: Response,
    op: (emit: ChatEmit) => Promise<void>,
  ): Promise<void> {
    const sse = openSse(res);
    try {
      await op((event, data) => sse.send(event, data));
    } catch (error) {
      const body =
        error instanceof HttpException
          ? (error.getResponse() as { error?: string })
          : undefined;
      sse.send('error', {
        error:
          body?.error ??
          (error instanceof Error ? error.message : 'Chat failed'),
      });
      sse.send('done', {});
    } finally {
      sse.end();
    }
  }

  @Post('messages')
  send(@Body() body: SendMessageDto, @Res() res: Response): Promise<void> {
    return this.stream(res, (emit) => this.chat.send(body.text.trim(), emit));
  }

  @Post('plans/:id/approve')
  approve(@Param('id') id: string, @Res() res: Response): Promise<void> {
    return this.stream(res, (emit) => this.chat.approve(id, emit));
  }

  @Post('plans/:id/reject')
  reject(
    @Param('id') id: string,
    @Body() body: RejectPlanDto,
    @Res() res: Response,
  ): Promise<void> {
    return this.stream(res, (emit) => this.chat.reject(id, body.note, emit));
  }

  @Post('reset')
  @HttpCode(200)
  reset(): { ok: boolean } {
    try {
      this.chat.reset();
      return { ok: true };
    } catch (error) {
      throw toHttpException(error, 'Could not reset the chat');
    }
  }

  @Get('current')
  current(): { conversation: ConversationDto | null } {
    try {
      return { conversation: this.chat.current() };
    } catch (error) {
      throw toHttpException(error, 'Could not load the chat');
    }
  }

  @Get('conversations')
  async list(): Promise<ConversationSummaryDto[]> {
    try {
      return await this.chat.list();
    } catch (error) {
      throw toHttpException(error, 'Could not load past chats');
    }
  }

  @Post('conversations/:id/open')
  @HttpCode(200)
  async open(@Param('id') id: string): Promise<ConversationDto> {
    try {
      return await this.chat.open(id);
    } catch (error) {
      throw toHttpException(error, 'Could not open the chat');
    }
  }
}
