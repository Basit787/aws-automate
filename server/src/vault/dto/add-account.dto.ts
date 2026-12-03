import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUrl, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import type { AddAccountInput } from '../types/vault.types.js';
import { KEY_ID_PATTERN, REGION_PATTERN } from './validation.js';

const isAws = (o: AddAccountDto) => !o.endpointUrl;

export class AddAccountDto implements AddAccountInput {
  @ApiProperty({ example: 'production' })
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name: string;

  @ApiProperty({ description: 'Any value is accepted when endpointUrl points at a local emulator' })
  @IsString()
  @MinLength(1)
  @ValidateIf(isAws)
  @Matches(KEY_ID_PATTERN, { message: 'accessKeyId: not a valid access key ID' })
  accessKeyId: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @ValidateIf(isAws)
  @MinLength(16, { message: 'secretAccessKey: not a valid secret access key' })
  secretAccessKey: string;

  @ApiProperty({ example: 'ap-south-1' })
  @IsString()
  @Matches(REGION_PATTERN, { message: 'region: not a valid AWS region' })
  region: string;

  @ApiPropertyOptional({ example: 'http://host.docker.internal:4566', description: 'Local AWS emulator (Floci, LocalStack)' })
  @IsOptional()
  @IsUrl({ require_tld: false, protocols: ['http', 'https'], require_protocol: true }, { message: 'endpointUrl: not a valid http(s) URL' })
  endpointUrl?: string;
}
