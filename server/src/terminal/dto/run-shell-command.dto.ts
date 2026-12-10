import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import type { RunShellCommandInput } from '../types/terminal.types.js';

export class RunShellCommandDto implements RunShellCommandInput {
  @ApiProperty({ example: 'i-0123456789abcdef0', description: 'The EC2 instance to run the command on' })
  @Matches(/^i-[0-9a-f]{8,17}$/)
  instanceId: string;

  @ApiProperty({ example: 'df -h', description: 'A shell command, run as root through SSM Run Command' })
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  command: string;

  @ApiPropertyOptional({ example: '/var/log', description: 'Working directory returned by the previous command' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  cwd?: string;

  @ApiPropertyOptional({ description: 'Required: commands change the instance' })
  @IsOptional()
  @IsBoolean()
  confirm?: boolean;
}
