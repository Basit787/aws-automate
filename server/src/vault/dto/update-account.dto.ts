import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsUrl, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import type { UpdateAccountInput } from '../types/vault.types.js';
import { ANY_REGION_PATTERN } from './validation.js';

export class UpdateAccountDto implements UpdateAccountInput {
  @ApiPropertyOptional({ example: 'staging' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name?: string;

  @ApiPropertyOptional({ example: 'eu-west-1', description: 'AWS region, or Azure location such as eastus' })
  @IsOptional()
  @IsString()
  @Matches(ANY_REGION_PATTERN, { message: 'region: not a valid region' })
  region?: string;

  @ApiPropertyOptional({ example: 'http://host.docker.internal:4566', description: 'Empty string clears it' })
  @IsOptional()
  @ValidateIf((o: UpdateAccountDto) => !!o.endpointUrl)
  @IsUrl({ require_tld: false, protocols: ['http', 'https'], require_protocol: true }, { message: 'endpointUrl: not a valid http(s) URL' })
  endpointUrl?: string;
}
