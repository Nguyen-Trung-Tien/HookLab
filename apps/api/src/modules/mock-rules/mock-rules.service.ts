import { HttpStatus, Injectable } from '@nestjs/common';
import { LRUCache } from 'lru-cache';
import {
  ERROR_CODES,
  type CreateMockRuleDto,
  type MockRuleDto,
  type UpdateMockRuleDto,
} from '@hooklab/shared';
import { AppException } from '../../common/exceptions/app.exception';
import { EndpointsService } from '../endpoints/endpoints.service';
import { MockRulesRepository, type MockRuleRow } from './mock-rules.repository';

const CACHE_MAX_ENTRIES = 500;
const CACHE_TTL_MS = 30_000;

@Injectable()
export class MockRulesService {
  private readonly activeRulesCache = new LRUCache<string, MockRuleRow[]>({
    max: CACHE_MAX_ENTRIES,
    ttl: CACHE_TTL_MS,
  });

  constructor(
    private readonly mockRulesRepo: MockRulesRepository,
    private readonly endpointsService: EndpointsService,
  ) {}

  async listByEndpoint(endpointId: string, workspaceId: string): Promise<MockRuleDto[]> {
    await this.endpointsService.getById(endpointId, workspaceId);
    const rows = await this.mockRulesRepo.listByEndpoint(endpointId);
    return rows.map((row) => this.toDto(row));
  }

  async create(
    endpointId: string,
    workspaceId: string,
    dto: CreateMockRuleDto,
  ): Promise<MockRuleDto> {
    const endpoint = await this.endpointsService.getById(endpointId, workspaceId);

    const created = await this.mockRulesRepo.create({
      endpointId: endpoint.id,
      name: dto.name,
      priority: dto.priority,
      isActive: dto.isActive,
      matchMethod: dto.matchMethod ?? null,
      matchPath: dto.matchPath ?? null,
      matchHeaders: dto.matchHeaders,
      statusCode: dto.statusCode,
      responseHeaders: dto.responseHeaders,
      responseBody: dto.responseBody,
      delayMs: dto.delayMs,
    });

    this.invalidateBySlug(endpoint.slug);
    return this.toDto(created);
  }

  async update(
    ruleId: string,
    workspaceId: string,
    dto: UpdateMockRuleDto,
  ): Promise<MockRuleDto> {
    const existing = await this.mockRulesRepo.findByIdInWorkspace(ruleId, workspaceId);
    if (!existing) {
      throw new AppException(
        ERROR_CODES.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        `Mock rule ${ruleId} not found.`,
      );
    }

    const updated = await this.mockRulesRepo.update(ruleId, {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.priority !== undefined ? { priority: dto.priority } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      ...(dto.matchMethod !== undefined ? { matchMethod: dto.matchMethod } : {}),
      ...(dto.matchPath !== undefined ? { matchPath: dto.matchPath } : {}),
      ...(dto.matchHeaders !== undefined ? { matchHeaders: dto.matchHeaders } : {}),
      ...(dto.statusCode !== undefined ? { statusCode: dto.statusCode } : {}),
      ...(dto.responseHeaders !== undefined ? { responseHeaders: dto.responseHeaders } : {}),
      ...(dto.responseBody !== undefined ? { responseBody: dto.responseBody } : {}),
      ...(dto.delayMs !== undefined ? { delayMs: dto.delayMs } : {}),
    });

    if (!updated) {
      throw new AppException(
        ERROR_CODES.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        `Mock rule ${ruleId} not found.`,
      );
    }

    this.invalidateBySlug(existing.endpointSlug);
    return this.toDto(updated);
  }

  async remove(ruleId: string, workspaceId: string): Promise<void> {
    const existing = await this.mockRulesRepo.findByIdInWorkspace(ruleId, workspaceId);
    if (!existing) {
      throw new AppException(
        ERROR_CODES.NOT_FOUND,
        HttpStatus.NOT_FOUND,
        `Mock rule ${ruleId} not found.`,
      );
    }

    await this.mockRulesRepo.delete(ruleId);
    this.invalidateBySlug(existing.endpointSlug);
  }

  async getActiveRulesBySlug(slug: string): Promise<MockRuleRow[]> {
    const cached = this.activeRulesCache.get(slug);
    if (cached !== undefined) {
      return cached;
    }

    const rules = await this.mockRulesRepo.listActiveByEndpointSlug(slug);
    this.activeRulesCache.set(slug, rules);
    return rules;
  }

  invalidateBySlug(slug: string): void {
    this.activeRulesCache.delete(slug);
  }

  matchRule(
    rules: MockRuleRow[],
    method: string,
    subPath: string,
    headers: Record<string, string>,
  ): MockRuleRow | null {
    const normalizedMethod = method.toUpperCase();
    const normalizedSubPath = this.normalizePath(subPath);

    for (const rule of rules) {
      if (rule.matchMethod && rule.matchMethod.toUpperCase() !== normalizedMethod) {
        continue;
      }

      if (rule.matchPath && rule.matchPath.trim().length > 0) {
        if (!this.matchesPath(rule.matchPath, normalizedSubPath)) {
          continue;
        }
      }

      if (!this.matchesHeaders(rule.matchHeaders, headers)) {
        continue;
      }

      return rule;
    }

    return null;
  }

  private matchesPath(rulePath: string, normalizedSubPath: string): boolean {
    const trimmed = rulePath.trim();
    if (trimmed === '*' || trimmed === '/*') {
      return true;
    }

    if (trimmed.endsWith('/*')) {
      const base = this.normalizePath(trimmed.slice(0, -2));
      return (
        base === '/' ||
        normalizedSubPath === base ||
        normalizedSubPath.startsWith(`${base}/`)
      );
    }

    if (trimmed.endsWith('*')) {
      const prefix = this.normalizePath(trimmed.slice(0, -1));
      return prefix === '/' || normalizedSubPath.startsWith(prefix);
    }

    const normalizedRulePath = this.normalizePath(trimmed);
    return (
      normalizedRulePath === '/' ||
      normalizedSubPath === normalizedRulePath ||
      normalizedSubPath.startsWith(`${normalizedRulePath}/`)
    );
  }

  private normalizePath(rawPath: string): string {
    const trimmed = rawPath.trim();
    const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    if (withLeading.length > 1 && withLeading.endsWith('/')) {
      return withLeading.slice(0, -1);
    }
    return withLeading;
  }

  private matchesHeaders(
    expected: Record<string, string>,
    actual: Record<string, string>,
  ): boolean {
    for (const [key, expectedVal] of Object.entries(expected)) {
      const actualVal = actual[key.toLowerCase()];
      if (actualVal !== expectedVal) {
        return false;
      }
    }
    return true;
  }

  private toDto(row: MockRuleRow): MockRuleDto {
    return {
      id: row.id,
      endpointId: row.endpointId,
      name: row.name,
      priority: row.priority,
      isActive: row.isActive,
      matchMethod: row.matchMethod,
      matchPath: row.matchPath,
      matchHeaders: row.matchHeaders,
      statusCode: row.statusCode,
      responseHeaders: row.responseHeaders,
      responseBody: row.responseBody,
      delayMs: row.delayMs,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }
}
