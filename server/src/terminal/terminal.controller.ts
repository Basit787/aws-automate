import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { toHttpException } from '../common/http/to-http-exception.js';
import { RunCommandDto } from './dto/run-command.dto.js';
import { TerminalService } from './terminal.service.js';
import type { RunCommandResponse } from './types/terminal.types.js';

@ApiTags('terminal')
@Controller('terminal')
export class TerminalController {
  constructor(private readonly terminal: TerminalService) {}

  @Post('run')
  @HttpCode(200)
  async run(@Body() body: RunCommandDto): Promise<RunCommandResponse> {
    try {
      return await this.terminal.run(body);
    } catch (error) {
      throw toHttpException(error, 'Could not run the command');
    }
  }
}
