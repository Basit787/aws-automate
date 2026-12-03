import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';
import type { SendMessageInput } from '../types/chat.types.js';

export class SendMessageDto implements SendMessageInput {
  @ApiProperty({ example: 'Create a private S3 bucket for logs' })
  @IsString()
  @MinLength(1)
  @MaxLength(20_000)
  text: string;
}
