import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import type { RunCommandInput } from '../types/terminal.types.js';

export class RunCommandDto implements RunCommandInput {
  @ApiProperty({ example: 's3 ls s3://my-bucket', description: 'An AWS CLI command; the leading "aws" is optional' })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  command: string;

  @ApiPropertyOptional({ description: 'Required to run a command that changes AWS' })
  @IsOptional()
  @IsBoolean()
  confirm?: boolean;
}
