import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
