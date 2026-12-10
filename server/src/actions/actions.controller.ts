import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { toHttpException } from '../common/http/to-http-exception.js';
import { ActionsService } from './actions.service.js';
import { ActionSummaryDto } from './dto/action-summary.dto.js';
import type { BundleDto } from './parsers/api.parser.js';
import { ALL_ACTIONS } from './registry.js';

@ApiTags('actions')
@Controller()
export class ActionsController {
  constructor(private readonly actions: ActionsService) {}

  @Get('actions')
  @ApiOkResponse({ type: [ActionSummaryDto] })
  list(): ActionSummaryDto[] {
    try {
      return ALL_ACTIONS.map((a) => ({
        id: a.id,
        service: a.service,
        level: a.level,
        mutating: a.mutating,
        description: a.description,
      }));
    } catch (error) {
      throw toHttpException(error, 'Could not list the actions');
    }
  }

  @Get('services/:service/resources')
  async resources(
    @Param('service') service: string,
  ): Promise<{ items: unknown }> {
    try {
      return { items: await this.actions.listResources(service) };
    } catch (error) {
      throw toHttpException(error, 'Could not load the resources');
    }
  }

  @Post('actions/:id/read')
  @HttpCode(200)
  async read(
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ): Promise<unknown> {
    try {
      return await this.actions.readFromDashboard(id, body);
    } catch (error) {
      throw toHttpException(error, 'Could not load the data');
    }
  }

  @Post('actions/:id/prepare')
  @HttpCode(200)
  async prepare(
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ): Promise<BundleDto> {
    try {
      return await this.actions.prepareFromDashboard(id, body);
    } catch (error) {
      throw toHttpException(error, 'Could not prepare the plan');
    }
  }
}
