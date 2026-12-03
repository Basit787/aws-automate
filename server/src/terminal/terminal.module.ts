import { Module } from '@nestjs/common';
import { ActionsModule } from '../actions/actions.module.js';
import { TerminalController } from './terminal.controller.js';
import { TerminalService } from './terminal.service.js';

@Module({
  imports: [ActionsModule],
  controllers: [TerminalController],
  providers: [TerminalService],
})
export class TerminalModule {}
