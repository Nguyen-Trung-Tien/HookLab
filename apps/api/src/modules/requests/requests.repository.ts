import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, ilike, isNotNull, or, sql, type SQL } from 'drizzle-orm';
import { DRIZZLE_DB, type DrizzleDb } from '../../db';
import { capturedRequests, endpoints } from '../../db/schema';

export type CapturedRequestRow = typeof capturedRequests.$inferSelect;
export type NewCapturedRequestRow = typeof capturedRequests.$inferInsert;

export interface ListCapturedRequestsParams {
  endpointId: string;
  limit: number;
  cursor?: { createdAt: Date; id: string };
  method?: string;
  status?: number;
  q?: string;
  jsonFilter?: Record<string, unknown>;
}

@Injectable()
export class RequestsRepository {
  constructor(@Inject(DRIZZLE_DB) private readonly db: DrizzleDb) {}

  async insert(input: NewCapturedRequestRow): Promise<CapturedRequestRow> {
    const rows = await this.db.insert(capturedRequests).values(input).returning();
    const created = rows[0];
    if (!created) {
      throw new Error('Failed to insert captured request');
    }
    return created;
  }

  async findByIdInWorkspace(
    requestId: string,
    workspaceId: string,
  ): Promise<CapturedRequestRow | null> {
    const rows = await this.db
      .select({ request: capturedRequests })
      .from(capturedRequests)
      .innerJoin(endpoints, eq(capturedRequests.endpointId, endpoints.id))
      .where(
        and(
          eq(capturedRequests.id, requestId),
          eq(endpoints.workspaceId, workspaceId),
        ),
      )
      .limit(1);

    return rows[0]?.request ?? null;
  }

  async listByEndpoint(params: ListCapturedRequestsParams): Promise<CapturedRequestRow[]> {
    const conditions: SQL[] = [eq(capturedRequests.endpointId, params.endpointId)];

    if (params.method) {
      conditions.push(eq(capturedRequests.method, params.method));
    }

    if (params.status !== undefined) {
      conditions.push(eq(capturedRequests.responseStatus, params.status));
    }

    if (params.q && params.q.length > 0) {
      const pattern = `%${params.q}%`;
      const searchCond = or(
        ilike(capturedRequests.path, pattern),
        ilike(capturedRequests.bodyRaw, pattern),
      );
      if (searchCond) {
        conditions.push(searchCond);
      }
    }

    if (params.jsonFilter) {
      conditions.push(isNotNull(capturedRequests.bodyJson));
      conditions.push(
        sql`${capturedRequests.bodyJson} @> ${JSON.stringify(params.jsonFilter)}::jsonb`,
      );
    }

    if (params.cursor) {
      conditions.push(
        sql`(${capturedRequests.createdAt}, ${capturedRequests.id}) < (${params.cursor.createdAt}, ${params.cursor.id})`,
      );
    }

    return this.db
      .select()
      .from(capturedRequests)
      .where(and(...conditions))
      .orderBy(desc(capturedRequests.createdAt), desc(capturedRequests.id))
      .limit(params.limit + 1);
  }

  async deleteByEndpoint(endpointId: string): Promise<void> {
    await this.db
      .delete(capturedRequests)
      .where(eq(capturedRequests.endpointId, endpointId));
  }

  async deleteExpiredBatch(limit = 1000): Promise<number> {
    const result = await this.db.execute(sql`
      WITH expired AS (
        SELECT id
        FROM captured_requests
        WHERE expires_at < NOW()
        LIMIT ${limit}
      )
      DELETE FROM captured_requests
      WHERE id IN (SELECT id FROM expired)
    `);
    return result.rowCount ?? 0;
  }
}
