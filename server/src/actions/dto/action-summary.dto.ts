import { ApiProperty } from '@nestjs/swagger';
import type { Level, ServiceId } from '../../permissions/catalog.js';
import type { ActionSummary } from '../types/action-summary.types.js';

export class ActionSummaryDto implements ActionSummary {
  @ApiProperty({ example: 's3_create_bucket' })
  id: string;

  @ApiProperty({ example: 's3' })
  service: ServiceId;

  @ApiProperty({ enum: ['view', 'create', 'edit', 'delete'] })
  level: Level;

  @ApiProperty()
  mutating: boolean;

  @ApiProperty()
  description: string;
}
