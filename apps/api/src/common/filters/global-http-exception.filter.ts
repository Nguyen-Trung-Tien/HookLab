import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { ZodError } from 'zod';
import { ERROR_CODES, type ApiErrorResponse, type ErrorCode } from '@hooklab/shared';
import { AppException } from '../exceptions/app.exception';

@Catch()
export class GlobalHttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalHttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();

    const { status, body } = this.normalizeException(exception);

    if (status >= 500) {
      this.logger.error(
        `Unhandled error [${body.code}]: ${body.message}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    void reply.status(status).send(body);
  }

  private normalizeException(exception: unknown): {
    status: number;
    body: ApiErrorResponse;
  } {
    const timestamp = new Date().toISOString();

    if (exception instanceof AppException) {
      return {
        status: exception.getStatus(),
        body: {
          code: exception.errorCode,
          message: exception.message,
          details: exception.details,
          timestamp,
        },
      };
    }

    if (exception instanceof ZodError) {
      return {
        status: HttpStatus.BAD_REQUEST,
        body: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message: 'Validation failed',
          details: {
            issues: exception.issues.map((issue) => ({
              path: issue.path.join('.'),
              message: issue.message,
            })),
          },
          timestamp,
        },
      };
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse();
      const message =
        typeof response === 'string'
          ? response
          : this.extractHttpMessage(response, exception.message);

      return {
        status,
        body: {
          code: this.mapStatusToErrorCode(status),
          message,
          timestamp,
        },
      };
    }

    if (
      typeof exception === 'object' &&
      exception !== null &&
      'statusCode' in exception &&
      typeof (exception as { statusCode: unknown }).statusCode === 'number'
    ) {
      const fastifyErr = exception as { statusCode: number; message?: string };
      return {
        status: fastifyErr.statusCode,
        body: {
          code: this.mapStatusToErrorCode(fastifyErr.statusCode),
          message: fastifyErr.message ?? 'Request error',
          timestamp,
        },
      };
    }

    return {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      body: {
        code: ERROR_CODES.INTERNAL_ERROR,
        message: 'An unexpected internal error occurred.',
        timestamp,
      },
    };
  }

  private extractHttpMessage(response: object, fallback: string): string {
    if ('message' in response && typeof response.message === 'string') {
      return response.message;
    }
    return fallback;
  }

  private mapStatusToErrorCode(status: number): ErrorCode {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return ERROR_CODES.VALIDATION_ERROR;
      case HttpStatus.UNAUTHORIZED:
        return ERROR_CODES.UNAUTHORIZED;
      case HttpStatus.FORBIDDEN:
        return ERROR_CODES.FORBIDDEN;
      case HttpStatus.NOT_FOUND:
        return ERROR_CODES.NOT_FOUND;
      case HttpStatus.CONFLICT:
        return ERROR_CODES.CONFLICT;
      case HttpStatus.GONE:
        return ERROR_CODES.ENDPOINT_INACTIVE;
      case HttpStatus.PAYLOAD_TOO_LARGE:
        return ERROR_CODES.PAYLOAD_TOO_LARGE;
      case HttpStatus.TOO_MANY_REQUESTS:
        return ERROR_CODES.RATE_LIMIT_EXCEEDED;
      default:
        return ERROR_CODES.INTERNAL_ERROR;
    }
  }
}
