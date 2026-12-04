import { HttpException } from '@nestjs/common';
import type { ErrorCode } from '@hooklab/shared';

export class AppException extends HttpException {
  constructor(
    public readonly errorCode: ErrorCode,
    statusCode: number,
    message: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message, statusCode);
  }
}
