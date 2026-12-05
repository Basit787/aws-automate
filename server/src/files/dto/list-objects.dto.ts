import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import type { ListObjectsInput } from '../types/files.types.js';

export class ListObjectsDto implements ListObjectsInput {
  @ApiProperty({ example: 'my-bucket' })
  @Matches(/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/)
  bucket: string;

  @ApiPropertyOptional({
    example: 'logs/2026/',
    description: 'Folder to list; ends with /',
  })
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  prefix?: string;
}
