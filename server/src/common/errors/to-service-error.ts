import { HttpException } from '@nestjs/common';
import { ActionError } from '../../actions/types.js';

// Errors meant for the user pass through; anything else gets the failing step's name, keeping the original as cause.
export const toServiceError = (error: unknown, message: string): Error => {
  if (error instanceof HttpException || error instanceof ActionError) {
    return error;
  }
  return new Error(
    `${message}: ${error instanceof Error ? error.message : String(error)}`,
    { cause: error },
  );
};
