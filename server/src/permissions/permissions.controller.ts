import { Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { toHttpException } from '../common/http/to-http-exception.js';
import {
  type PermissionsResponseDto,
  toPermissionsDto,
} from './parsers/api.parser.js';
import { PermissionsService } from './permissions.service.js';

@ApiTags('permissions')
@Controller('permissions')
export class PermissionsController {
  constructor(private readonly permissions: PermissionsService) {}

  @Get()
  async get(): Promise<PermissionsResponseDto> {
    try {
      return toPermissionsDto(await this.permissions.getOrRefresh());
    } catch (error) {
      throw toHttpException(error, 'Could not check your permissions');
    }
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(): Promise<PermissionsResponseDto> {
    try {
      return toPermissionsDto(await this.permissions.refresh());
    } catch (error) {
      throw toHttpException(error, 'Could not refresh your permissions');
    }
  }
}
