import { isAxiosError } from 'axios';

export type ApiErrorBody = {
  error?: string;
  state?: string;
  missing?: string[];
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public body: ApiErrorBody,
    message: string,
  ) {
    super(message);
  }
}

export const toApiError = (error: unknown, fallback: string): ApiError => {
  if (error instanceof ApiError) {
    return error;
  }
  if (isAxiosError<ApiErrorBody>(error)) {
    const body = error.response?.data ?? {};
    const message = body.missing?.length
      ? `${body.error ?? fallback}. Missing: ${body.missing.join(', ')}`
      : (body.error ?? fallback);
    return new ApiError(error.response?.status ?? 0, body, message);
  }
  return new ApiError(0, {}, error instanceof Error ? error.message : fallback);
};
