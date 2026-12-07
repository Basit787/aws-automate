import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PROVIDERS, type Provider } from '../../aws/types.js';
import type { AccountView, IdentityType, IdentityView, VaultStateResponse } from '../types/vault.types.js';

export class IdentityDto implements IdentityView {
  @ApiProperty()
  account: string;

  @ApiProperty()
  arn: string;

  @ApiProperty({ enum: ['user', 'root'] })
  type: IdentityType;
}

export class AccountDto implements AccountView {
  @ApiProperty()
  id: string;

  @ApiProperty({ example: 'production' })
  name: string;

  @ApiProperty({ enum: PROVIDERS })
  provider: Provider;

  @ApiPropertyOptional({ nullable: true, description: 'Azure only' })
  tenantId: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Azure only' })
  subscriptionId: string | null;

  @ApiProperty({ example: 'AKIA••••WXYZ' })
  maskedKeyId: string;

  @ApiProperty()
  region: string;

  @ApiPropertyOptional({ nullable: true, example: 'http://host.docker.internal:4566' })
  endpointUrl: string | null;

  @ApiPropertyOptional({ type: IdentityDto, nullable: true })
  identity: IdentityDto | null;

  @ApiProperty()
  active: boolean;
}

export class VaultStateDto implements VaultStateResponse {
  @ApiProperty()
  activeAccountId: string;

  @ApiProperty({ example: 'production' })
  accountName: string;

  @ApiProperty({ enum: PROVIDERS })
  provider: Provider;

  @ApiPropertyOptional({ type: IdentityDto, nullable: true })
  identity: IdentityDto | null;

  @ApiProperty({ example: 'AKIA••••WXYZ' })
  maskedKeyId: string;

  @ApiProperty()
  region: string;

  @ApiProperty({ type: [AccountDto] })
  accounts: AccountDto[];

  @ApiPropertyOptional()
  rootWarning?: boolean;
}
