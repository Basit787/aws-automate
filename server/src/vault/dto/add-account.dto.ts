import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUrl, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { PROVIDERS, type Provider } from '../../aws/types.js';
import type { AddAccountInput } from '../types/vault.types.js';
import { GUID_PATTERN, KEY_ID_PATTERN, REGION_PATTERN } from './validation.js';

const isAzure = (o: AddAccountDto) => o.provider === 'azure';
const isAws = (o: AddAccountDto) => !isAzure(o) && !o.endpointUrl;

export class AddAccountDto implements AddAccountInput {
  @ApiPropertyOptional({ enum: PROVIDERS, default: 'aws' })
  @IsOptional()
  @IsIn(PROVIDERS, { message: 'provider: must be aws or azure' })
  provider?: Provider;

  @ApiPropertyOptional({ description: 'Azure: directory (tenant) ID' })
  @ValidateIf(isAzure)
  @IsString()
  @Matches(GUID_PATTERN, { message: 'tenantId: not a valid Azure tenant ID' })
  tenantId?: string;

  @ApiPropertyOptional({ description: 'Azure: subscription ID' })
  @ValidateIf(isAzure)
  @IsString()
  @Matches(GUID_PATTERN, { message: 'subscriptionId: not a valid Azure subscription ID' })
  subscriptionId?: string;

  @ApiProperty({ example: 'production' })
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name: string;

  @ApiProperty({
    description: 'AWS: access key ID (any value for a local emulator). Azure: the service principal client (application) ID',
  })
  @IsString()
  @MinLength(1)
  @ValidateIf(isAws)
  @Matches(KEY_ID_PATTERN, { message: 'accessKeyId: not a valid access key ID' })
  accessKeyId: string;

  @ApiProperty({ description: 'AWS: secret access key. Azure: the client secret' })
  @IsString()
  @MinLength(1)
  @ValidateIf(isAws)
  @MinLength(16, { message: 'secretAccessKey: not a valid secret access key' })
  secretAccessKey: string;

  @ApiProperty({ example: 'ap-south-1', description: 'AWS region, or Azure location such as eastus' })
  @IsString()
  @ValidateIf((o: AddAccountDto) => !isAzure(o))
  @Matches(REGION_PATTERN, { message: 'region: not a valid AWS region' })
  region: string;

  @ApiPropertyOptional({ example: 'http://host.docker.internal:4566', description: 'AWS only: local emulator (Floci, LocalStack)' })
  @IsOptional()
  @IsUrl({ require_tld: false, protocols: ['http', 'https'], require_protocol: true }, { message: 'endpointUrl: not a valid http(s) URL' })
  endpointUrl?: string;
}
