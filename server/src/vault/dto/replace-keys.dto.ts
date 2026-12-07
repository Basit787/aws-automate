import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MinLength } from 'class-validator';
import type { ReplaceKeysInput } from '../types/vault.types.js';
import { GUID_PATTERN, KEY_ID_PATTERN } from './validation.js';

const KEY_ID_OR_GUID_PATTERN = new RegExp(`${KEY_ID_PATTERN.source}|${GUID_PATTERN.source}`, 'i');

export class ReplaceKeysDto implements ReplaceKeysInput {
  @ApiProperty({ description: 'AWS access key ID, or the Azure client ID' })
  @IsString()
  @Matches(KEY_ID_OR_GUID_PATTERN, { message: 'accessKeyId: not a valid access key or client ID' })
  accessKeyId: string;

  @ApiProperty({ description: 'AWS secret access key, or the Azure client secret' })
  @IsString()
  @MinLength(16, { message: 'secretAccessKey: not a valid secret access key' })
  secretAccessKey: string;
}
