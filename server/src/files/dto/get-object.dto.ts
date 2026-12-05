import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import type { GetObjectInput } from '../types/files.types.js';

export class GetObjectDto implements GetObjectInput {
  @ApiProperty({ example: 'my-bucket' })
  @Matches(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/)
  bucket: string;

  @ApiProperty({ example: 'logs/2026/app.log' })
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  key: string;

  @ApiPropertyOptional({
    description: '"1" shows the file in the browser instead of downloading it',
  })
  @IsOptional()
  @IsIn(['1'])
  inline?: string;
}
