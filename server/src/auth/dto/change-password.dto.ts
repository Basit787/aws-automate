import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MinLength } from 'class-validator';
import { MIN_PASSWORD } from '../../vault/dto/validation.js';
import type { ChangePasswordInput } from '../types/auth.types.js';

export class ChangePasswordDto implements ChangePasswordInput {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  oldPassword: string;

  @ApiProperty({ minLength: MIN_PASSWORD })
  @IsString()
  @MinLength(MIN_PASSWORD, { message: `Password must be at least ${MIN_PASSWORD} characters` })
  newPassword: string;
}
