import { ForbiddenException, HttpException, InternalServerErrorException, Logger } from '@nestjs/common';
import { ActionError } from '../../actions/types.js';

const logger = new Logger('Http');

export const toHttpException = (error: unknown, message: string): HttpException => {
  if (error instanceof HttpException) {
    return error;
  }
  if (error instanceof ActionError) {
    return new ForbiddenException({ error: error.message });
  }
  logger.error(message, error instanceof Error ? error.stack : String(error));
  return new InternalServerErrorException({ error: message });
};
