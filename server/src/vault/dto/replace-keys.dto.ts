import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MinLength } from 'class-validator';
import type { ReplaceKeysInput } from '../types/vault.types.js';
import { KEY_ID_PATTERN } from './validation.js';

export class ReplaceKeysDto implements ReplaceKeysInput {
  @ApiProperty()
  @IsString()
  @Matches(KEY_ID_PATTERN, { message: 'accessKeyId: not a valid access key ID' })
  accessKeyId: string;

  @ApiProperty()
  @IsString()
  @MinLength(16, { message: 'secretAccessKey: not a valid secret access key' })
  secretAccessKey: string;
}
