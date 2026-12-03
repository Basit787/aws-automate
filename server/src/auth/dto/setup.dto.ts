import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';
import { MIN_PASSWORD } from '../../vault/dto/validation.js';
import type { SetupInput } from '../types/auth.types.js';

export class SetupDto implements SetupInput {
  @ApiProperty({ example: 'Basit' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name: string;

  @ApiProperty({ example: 'me@example.com' })
  @IsEmail({}, { message: 'email: not a valid email address' })
  email: string;

  @ApiProperty({ minLength: MIN_PASSWORD })
  @IsString()
  @MinLength(MIN_PASSWORD, { message: `Password must be at least ${MIN_PASSWORD} characters` })
  password: string;
}
