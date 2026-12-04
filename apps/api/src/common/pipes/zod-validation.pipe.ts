import { HttpStatus, PipeTransform } from '@nestjs/common';
import type { ZodType, ZodTypeDef } from 'zod';
import { ERROR_CODES } from '@hooklab/shared';
import { AppException } from '../exceptions/app.exception';

export class ZodValidationPipe<TOutput> implements PipeTransform<unknown, TOutput> {
  constructor(private readonly schema: ZodType<TOutput, ZodTypeDef, unknown>) {}

  transform(value: unknown): TOutput {
    const parsed = this.schema.safeParse(value);
    if (!parsed.success) {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        HttpStatus.BAD_REQUEST,
        'Validation failed',
        {
          issues: parsed.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        },
      );
    }
    return parsed.data;
  }
}
