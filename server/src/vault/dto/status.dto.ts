import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
