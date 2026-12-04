import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  type CapturedRequestDetailDto,
  type CapturedRequestSummaryDto,
  type ListRequestsQuery,
  type PaginatedResponse,
} from '@hooklab/shared';
import { z } from 'zod';
import { AppException } from '../../common/exceptions/app.exception';
import { EndpointsService } from '../endpoints/endpoints.service';
import { RequestsRepository, type CapturedRequestRow } from './requests.repository';

const UUID_SCHEMA = z.string().uuid();
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

@Injectable()
export class RequestsService {
  constructor(
    private readonly requestsRepo: RequestsRepository,
    private readonly endpointsService: EndpointsService,
  ) {}

  async listByEndpoint(
    endpointId: string,
    workspaceId: string,
    query: ListRequestsQuery,
  ): Promise<PaginatedResponse<CapturedRequestSummaryDto>> {
    await this.endpointsService.getById(endpointId, workspaceId);

    const cursor = query.cursor ? this.decodeCursor(query.cursor) : undefined;
    const jsonFilter = query.jsonQuery ? this.parseJsonQuery(query.jsonQuery) : undefined;

    const rows = await this.requestsRepo.listByEndpoint({
      endpointId,
      limit: query.limit,
      cursor,
      method: query.method,
      status: query.status,
      q: query.q,
      jsonFilter,
    });

    const hasMore = rows.length > query.limit;
    const pageRows = hasMore ? rows.slice(0, query.limit) : rows;
    const lastRow = pageRows[pageRows.length - 1];
    const nextCursor =
      hasMore && lastRow ? this.encodeCursor(lastRow.createdAt, lastRow.id) : null;

    return {
      items: pageRows.map((row) => this.toSummaryDto(row)),
      nextCursor,
      hasMore,
    };
  }

  async getById(
    requestId: string,
    workspaceId: string,
  ): Promise<CapturedRequestDetailDto> {
    const row = await this.requestsRepo.findByIdInWorkspace(requestId, workspaceId);
    if (!row) {
      throw new AppException(
        ERROR_CODES.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        `Captured request ${requestId} not found.`,
      );
    }
    return this.toDetailDto(row);
  }

  async clearByEndpoint(endpointId: string, workspaceId: string): Promise<void> {
    await this.endpointsService.getById(endpointId, workspaceId);
    await this.requestsRepo.deleteByEndpoint(endpointId);
  }

  toSummaryDto(row: CapturedRequestRow): CapturedRequestSummaryDto {
    return {
      id: row.id,
      endpointId: row.endpointId,
      method: row.method,
      path: row.path,
      matchedRuleId: row.matchedRuleId,
      responseStatus: row.responseStatus,
      latencyMs: row.latencyMs,
      bodySizeBytes: row.bodySizeBytes,
      sourceIp: row.sourceIp,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private toDetailDto(row: CapturedRequestRow): CapturedRequestDetailDto {
    return {
      ...this.toSummaryDto(row),
      queryParams: row.queryParams,
      headers: row.headers,
      bodyRaw: row.bodyRaw,
      bodyJson: row.bodyJson ?? null,
      expiresAt: row.expiresAt.toISOString(),
    };
  }

  private encodeCursor(createdAt: Date, id: string): string {
    return Buffer.from(`${createdAt.toISOString()}|${id}`, 'utf8').toString('base64url');
  }

  private decodeCursor(cursor: string): { createdAt: Date; id: string } {
    let decoded: string;
    try {
      decoded = Buffer.from(cursor, 'base64url').toString('utf8');
    } catch {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        HttpStatus.BAD_REQUEST,
        'Invalid pagination cursor.',
      );
    }

    const parts = decoded.split('|');
    if (parts.length !== 2) {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        HttpStatus.BAD_REQUEST,
        'Invalid pagination cursor format.',
      );
    }

    const [isoDate, id] = parts;
    const createdAt = isoDate ? new Date(isoDate) : null;
    const validUuid = id ? UUID_SCHEMA.safeParse(id).success : false;

    if (!createdAt || Number.isNaN(createdAt.getTime()) || !validUuid || !id) {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        HttpStatus.BAD_REQUEST,
        'Invalid pagination cursor values.',
      );
    }

    return { createdAt, id };
  }

  parseJsonQuery(raw: string): Record<string, unknown> {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        HttpStatus.BAD_REQUEST,
        'jsonQuery cannot be empty.',
      );
    }

    if (trimmed.startsWith('{')) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          throw new Error('Not a plain JSON object');
        }
        return parsed as Record<string, unknown>;
      } catch {
        throw new AppException(
          ERROR_CODES.VALIDATION_ERROR,
          HttpStatus.BAD_REQUEST,
          'jsonQuery must be a valid JSON object or key.path=value expression.',
        );
      }
    }

    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        HttpStatus.BAD_REQUEST,
        'jsonQuery must be a valid JSON object or key.path=value expression.',
      );
    }

    const keyPath = trimmed.slice(0, eqIdx).trim();
    const rawValue = trimmed.slice(eqIdx + 1).trim();
    const segments = keyPath.split('.').filter((s) => s.length > 0);

    if (segments.length === 0 || segments.some((seg) => FORBIDDEN_KEYS.has(seg))) {
      throw new AppException(
        ERROR_CODES.VALIDATION_ERROR,
        HttpStatus.BAD_REQUEST,
        'Invalid key path in jsonQuery.',
      );
    }

    const coercedValue = this.coerceShorthandValue(rawValue);
    const root: Record<string, unknown> = {};
    let current = root;

    for (let i = 0; i < segments.length - 1; i += 1) {
      const seg = segments[i];
      if (!seg) continue;
      const next: Record<string, unknown> = {};
      current[seg] = next;
      current = next;
    }

    const leaf = segments[segments.length - 1];
    if (leaf) {
      current[leaf] = coercedValue;
    }

    return root;
  }

  private coerceShorthandValue(raw: string): unknown {
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    if (raw === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(raw)) {
      const num = Number(raw);
      if (Number.isFinite(num)) {
        return num;
      }
    }
    if (
      (raw.startsWith('"') && raw.endsWith('"')) ||
      (raw.startsWith("'") && raw.endsWith("'"))
    ) {
      return raw.slice(1, -1);
    }
    return raw;
  }
}
