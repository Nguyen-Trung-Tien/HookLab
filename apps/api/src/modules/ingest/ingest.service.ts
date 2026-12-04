import { HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@hooklab/shared';
import { AppException } from '../../common/exceptions/app.exception';
import { env } from '../../config/env';
import { EndpointsRepository } from '../endpoints/endpoints.repository';
import { MockRulesService } from '../mock-rules/mock-rules.service';
import { RequestsRepository } from '../requests/requests.repository';
import { RequestsService } from '../requests/requests.service';
import { SseHubService } from '../sse/sse-hub.service';

const MAX_BODY_BYTES = 1_048_576;
const MAX_MOCK_DELAY_MS = 10_000;

export interface IngestInput {
  slug: string;
  method: string;
  fullUrl: string;
  queryParams: Record<string, unknown>;
  headers: Record<string, string>;
  bodyRaw: string | null;
  sourceIp: string | null;
}

export interface IngestResult {
  statusCode: number;
  headers: Record<string, string>;
  body: unknown;
}

@Injectable()
export class IngestService {
  constructor(
    private readonly endpointsRepo: EndpointsRepository,
    private readonly mockRulesService: MockRulesService,
    private readonly requestsRepo: RequestsRepository,
    private readonly requestsService: RequestsService,
    private readonly sseHub: SseHubService,
  ) {}

  async handleIngest(input: IngestInput): Promise<IngestResult> {
    const startMs = Date.now();
    const endpoint = await this.endpointsRepo.findBySlug(input.slug);

    if (!endpoint) {
      throw new AppException(
        ERROR_CODES.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        `Endpoint "${input.slug}" not found.`,
      );
    }

    if (!endpoint.isActive) {
      throw new AppException(
        ERROR_CODES.ENDPOINT_INACTIVE,
        HttpStatus.GONE,
        `Endpoint "${input.slug}" is currently inactive.`,
      );
    }

    const bodySizeBytes =
      input.bodyRaw !== null ? Buffer.byteLength(input.bodyRaw, 'utf8') : 0;

    if (bodySizeBytes > MAX_BODY_BYTES) {
      throw new AppException(
        ERROR_CODES.PAYLOAD_TOO_LARGE,
        HttpStatus.PAYLOAD_TOO_LARGE,
        'Ingest payload exceeds 1MB limit.',
        { maxBytes: MAX_BODY_BYTES, receivedBytes: bodySizeBytes },
      );
    }

    const bodyJson = this.safeParseJson(input.bodyRaw);
    const pathWithoutQuery = input.fullUrl.split('?')[0] ?? `/m/${input.slug}`;
    const subPath = this.extractSubPath(pathWithoutQuery, input.slug);

    const activeRules = await this.mockRulesService.getActiveRulesBySlug(input.slug);
    const matchedRule = this.mockRulesService.matchRule(
      activeRules,
      input.method,
      subPath,
      input.headers,
    );

    if (matchedRule && matchedRule.delayMs > 0) {
      const clampedDelay = Math.min(Math.max(matchedRule.delayMs, 0), MAX_MOCK_DELAY_MS);
      await this.sleep(clampedDelay);
    }

    const responseStatus = matchedRule ? matchedRule.statusCode : HttpStatus.OK;
    const latencyMs = Math.max(0, Date.now() - startMs);
    const expiresAt = new Date(Date.now() + env.RETENTION_DAYS * 86_400_000);

    const saved = await this.requestsRepo.insert({
      endpointId: endpoint.id,
      method: input.method.toUpperCase(),
      path: pathWithoutQuery,
      queryParams: input.queryParams,
      headers: input.headers,
      bodyRaw: input.bodyRaw,
      bodyJson,
      bodySizeBytes,
      sourceIp: input.sourceIp,
      matchedRuleId: matchedRule ? matchedRule.id : null,
      responseStatus,
      latencyMs,
      expiresAt,
    });

    this.sseHub.publishRequestCaptured(
      endpoint.id,
      this.requestsService.toSummaryDto(saved),
    );

    if (matchedRule) {
      return {
        statusCode: matchedRule.statusCode,
        headers: matchedRule.responseHeaders,
        body: matchedRule.responseBody,
      };
    }

    return {
      statusCode: HttpStatus.OK,
      headers: { 'content-type': 'application/json' },
      body: {
        ok: true,
        captured: true,
        requestId: saved.id,
      },
    };
  }

  private safeParseJson(raw: string | null): unknown | null {
    if (raw === null || raw.trim().length === 0) {
      return null;
    }
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      return null;
    }
  }

  private extractSubPath(fullPath: string, slug: string): string {
    const prefix = `/m/${slug}`;
    if (!fullPath.startsWith(prefix)) {
      return '/';
    }
    const rest = fullPath.slice(prefix.length);
    return rest.length === 0 ? '/' : rest;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(resolve, ms);
    });
  }
}
