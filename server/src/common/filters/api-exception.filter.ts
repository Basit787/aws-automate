import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    if (res.headersSent) {
      return;
    }
    if (!(exception instanceof HttpException)) {
      this.logger.error('Unhandled error', exception instanceof Error ? exception.stack : String(exception));
      res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ error: 'Something went wrong' });
      return;
    }
    const status = exception.getStatus();
    const body = exception.getResponse();
    if (typeof body === 'object' && body !== null && typeof (body as { error?: unknown }).error === 'string' && !('statusCode' in body)) {
      res.status(status).json(body);
      return;
    }
    const message = typeof body === 'string' ? body : (body as { message?: string | string[] }).message;
    res.status(status).json({ error: Array.isArray(message) ? message.join('; ') : (message ?? exception.message) });
  }
}
