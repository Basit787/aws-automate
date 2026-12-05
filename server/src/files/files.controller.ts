import { rmSync } from 'node:fs';
import {
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { toHttpException } from '../common/http/to-http-exception.js';
import { GetObjectDto } from './dto/get-object.dto.js';
import { ListObjectsDto } from './dto/list-objects.dto.js';
import { FilesService } from './files.service.js';
import type {
  ListObjectsResponse,
  StageUploadResponse,
} from './types/files.types.js';

@ApiTags('files')
@Controller('files')
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @Get('s3/objects')
  async listObjects(
    @Query() query: ListObjectsDto,
  ): Promise<ListObjectsResponse> {
    try {
      return await this.files.listObjects(query);
    } catch (error) {
      throw toHttpException(error, 'Could not list the files');
    }
  }

  @Post('s3/uploads')
  @HttpCode(200)
  async stage(@Req() req: Request): Promise<StageUploadResponse> {
    try {
      return await this.files.stage(req);
    } catch (error) {
      throw toHttpException(error, 'Could not upload the file');
    }
  }

  @Get('s3/object')
  async download(
    @Query() query: GetObjectDto,
    @Res() res: Response,
  ): Promise<void> {
    try {
      const object = await this.files.download(query);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      if (query.inline) {
        // bucket files are untrusted: a sandboxed page can't reach the app's cookie or API
        res.setHeader('Content-Security-Policy', 'sandbox');
        res.setHeader(
          'Content-Disposition',
          `inline; filename*=UTF-8''${encodeURIComponent(object.name)}`,
        );
      } else {
        res.attachment(object.name);
      }
      res.type(object.contentType);
      res.sendFile(object.file, () => rmSync(object.file, { force: true }));
    } catch (error) {
      throw toHttpException(error, 'Could not download the file');
    }
  }
}
