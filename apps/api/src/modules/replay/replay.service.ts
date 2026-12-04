import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  REPLAY_STATUSES,
  type ReplayLogDto,
  type ReplayRequestDto,
} from '@hooklab/shared';
import { AppException } from '../../common/exceptions/app.exception';
import { RequestsRepository } from '../requests/requests.repository';
import { ReplayRepository, type ReplayLogRow } from './replay.repository';
import { SsrfGuardService } from './ssrf-guard.service';

const REQUEST_TIMEOUT_MS = 10_000;
const RETRY_BACKOFF_MS = [1000, 2000, 4000] as const;
const MAX_ATTEMPTS = RETRY_BACKOFF_MS.length + 1;

const HOP_BY_HOP_HEADERS = new Set([
  'host',
  'content-length',
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

@Injectable()
export class ReplayService {
  constructor(
    private readonly requestsRepo: RequestsRepository,
    private readonly replayRepo: ReplayRepository,
    private readonly ssrfGuard: SsrfGuardService,
  ) {}

  async listLogs(requestId: string, workspaceId: string): Promise<ReplayLogDto[]> {
    const captured = await this.requestsRepo.findByIdInWorkspace(requestId, workspaceId);
    if (!captured) {
      throw new AppException(
        ERROR_CODES.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        `Captured request ${requestId} not found.`,
      );
    }

    const rows = await this.replayRepo.listByCapturedRequestId(requestId);
    return rows.map((row) => this.toDto(row));
  }

  async replay(
    requestId: string,
    workspaceId: string,
    userId: string,
    dto: ReplayRequestDto,
  ): Promise<ReplayLogDto> {
    const captured = await this.requestsRepo.findByIdInWorkspace(requestId, workspaceId);
    if (!captured) {
      throw new AppException(
        ERROR_CODES.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        `Captured request ${requestId} not found.`,
      );
    }

    const method = (dto.method ?? captured.method).toUpperCase();
    const requestHeaders = this.sanitizeHeaders(dto.headers ?? captured.headers);
    const requestBody =
      dto.body !== undefined ? dto.body : captured.bodyRaw;

    const startMs = Date.now();
    let attemptCount = 0;

    while (attemptCount < MAX_ATTEMPTS) {
      attemptCount += 1;

      try {
        await this.ssrfGuard.assertSafeTargetUrl(dto.targetUrl);
      } catch (err: unknown) {
        const durationMs = Math.max(0, Date.now() - startMs);
        const message =
          err instanceof Error ? err.message : 'Blocked by SSRF Guard.';
        await this.replayRepo.createLog({
          capturedRequestId: captured.id,
          triggeredBy: userId,
          targetUrl: dto.targetUrl,
          requestMethod: method,
          requestHeaders,
          requestBody,
          status: REPLAY_STATUSES.FAILED,
          responseStatus: null,
          responseHeaders: null,
          responseBody: null,
          attemptCount,
          durationMs,
          errorMessage: message,
        });
        throw err;
      }

      try {
        const canHaveBody = method !== 'GET' && method !== 'HEAD';
        const response = await fetch(dto.targetUrl, {
          method,
          headers: requestHeaders,
          body: canHaveBody && requestBody !== null ? requestBody : undefined,
          redirect: 'manual',
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });

        if (response.status >= 300 && response.status <= 399) {
          const durationMs = Math.max(0, Date.now() - startMs);
          const errMessage = `Replay target returned ${response.status} redirect, which is blocked by SSRF policy.`;
          await this.replayRepo.createLog({
            capturedRequestId: captured.id,
            triggeredBy: userId,
            targetUrl: dto.targetUrl,
            requestMethod: method,
            requestHeaders,
            requestBody,
            status: REPLAY_STATUSES.FAILED,
            responseStatus: response.status,
            responseHeaders: this.extractResponseHeaders(response.headers),
            responseBody: null,
            attemptCount,
            durationMs,
            errorMessage: errMessage,
          });
          throw new AppException(
            ERROR_CODES.SSRF_BLOCKED,
            HttpStatus.UNPROCESSABLE_ENTITY,
            errMessage,
            { statusCode: response.status },
          );
        }

        const respHeaders = this.extractResponseHeaders(response.headers);
        const respBody = await response.text();

        if (response.status >= 500 && attemptCount < MAX_ATTEMPTS) {
          const backoffMs = RETRY_BACKOFF_MS[attemptCount - 1] ?? 1000;
          await this.sleep(backoffMs);
          continue;
        }

        const durationMs = Math.max(0, Date.now() - startMs);
        const isSuccess = response.status >= 200 && response.status < 300;
        const saved = await this.replayRepo.createLog({
          capturedRequestId: captured.id,
          triggeredBy: userId,
          targetUrl: dto.targetUrl,
          requestMethod: method,
          requestHeaders,
          requestBody,
          status: isSuccess ? REPLAY_STATUSES.SUCCESS : REPLAY_STATUSES.FAILED,
          responseStatus: response.status,
          responseHeaders: respHeaders,
          responseBody: respBody,
          attemptCount,
          durationMs,
          errorMessage: isSuccess ? null : `Target responded with HTTP ${response.status}`,
        });

        return this.toDto(saved);
      } catch (err: unknown) {
        if (err instanceof AppException) {
          throw err;
        }

        if (attemptCount < MAX_ATTEMPTS) {
          const backoffMs = RETRY_BACKOFF_MS[attemptCount - 1] ?? 1000;
          await this.sleep(backoffMs);
          continue;
        }

        const durationMs = Math.max(0, Date.now() - startMs);
        const errorMessage =
          err instanceof Error ? err.message : 'Replay target request failed.';

        await this.replayRepo.createLog({
          capturedRequestId: captured.id,
          triggeredBy: userId,
          targetUrl: dto.targetUrl,
          requestMethod: method,
          requestHeaders,
          requestBody,
          status: REPLAY_STATUSES.FAILED,
          responseStatus: null,
          responseHeaders: null,
          responseBody: null,
          attemptCount,
          durationMs,
          errorMessage,
        });

        throw new AppException(
          ERROR_CODES.REPLAY_TARGET_ERROR,
          HttpStatus.BAD_GATEWAY,
          `Replay failed after ${attemptCount} attempts: ${errorMessage}`,
          { attemptCount, targetUrl: dto.targetUrl },
        );
      }
    }

    throw new AppException(
      ERROR_CODES.REPLAY_TARGET_ERROR,
      HttpStatus.BAD_GATEWAY,
      'Replay failed unexpectedly.',
    );
  }

  private sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
    const clean: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers)) {
      if (HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
        continue;
      }
      clean[key] = value;
    }
    return clean;
  }

  private extractResponseHeaders(headers: Headers): Record<string, string> {
    const result: Record<string, string> = {};
    headers.forEach((value, key) => {
      result[key] = value;
    });
    return result;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }

  private toDto(row: ReplayLogRow): ReplayLogDto {
    return {
      id: row.id,
      capturedRequestId: row.capturedRequestId,
      triggeredBy: row.triggeredBy,
      targetUrl: row.targetUrl,
      requestMethod: row.requestMethod,
      requestHeaders: row.requestHeaders,
      requestBody: row.requestBody,
      status: row.status,
      responseStatus: row.responseStatus,
      responseHeaders: row.responseHeaders,
      responseBody: row.responseBody,
      attemptCount: row.attemptCount,
      durationMs: row.durationMs,
      errorMessage: row.errorMessage,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
