import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/public.decorator.js';
import { toHttpException } from '../common/http/to-http-exception.js';
import { DocsService } from './docs.service.js';
import { toDocSummaryDto } from './parsers/api.parser.js';
import type { DocPage, DocSummary } from './types/docs.types.js';

// docs hold no account data, so they are readable before sign-in (the welcome page links them)
@ApiTags('docs')
@Controller('docs')
export class DocsController {
  constructor(private readonly docs: DocsService) {}

  @Public()
  @Get()
  async list(): Promise<DocSummary[]> {
    try {
      return (await this.docs.list()).map(toDocSummaryDto);
    } catch (error) {
      throw toHttpException(error, 'Could not list the docs');
    }
  }

  @Public()
  @Get(':slug')
  async get(@Param('slug') slug: string): Promise<DocPage> {
    try {
      return await this.docs.get(slug);
    } catch (error) {
      throw toHttpException(error, 'Could not read the doc');
    }
  }
}
