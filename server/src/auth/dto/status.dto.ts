import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PROVIDERS, type Provider } from '../../aws/types.js';
import { AccountDto, IdentityDto } from '../../vault/dto/status.dto.js';
import type { AppState, AppUser, StatusResponse } from '../types/auth.types.js';

export class AppUserDto implements AppUser {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  email: string;
}

export class StatusDto implements StatusResponse {
  @ApiProperty({ enum: ['setup', 'signed_out', 'locked', 'needs_account', 'unlocked'] })
  state: AppState;

  @ApiPropertyOptional({ type: AppUserDto })
  user?: AppUserDto;

  @ApiPropertyOptional()
  activeAccountId?: string;

  @ApiPropertyOptional()
  accountName?: string;

  @ApiPropertyOptional({ enum: PROVIDERS })
  provider?: Provider;

  @ApiPropertyOptional({ type: IdentityDto, nullable: true })
  identity?: IdentityDto | null;

  @ApiPropertyOptional()
  maskedKeyId?: string;

  @ApiPropertyOptional()
  region?: string;

  @ApiPropertyOptional({ type: [AccountDto] })
  accounts?: AccountDto[];

  @ApiPropertyOptional()
  rootWarning?: boolean;
}
