import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';
import type { UnlockInput } from '../types/auth.types.js';

export class UnlockDto implements UnlockInput {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  password: string;
}
