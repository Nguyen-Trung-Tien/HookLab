import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { DRIZZLE_DB, type DrizzleDb } from '../../db';
import { endpoints, mockRules } from '../../db/schema';

export type MockRuleRow = typeof mockRules.$inferSelect;
export type NewMockRuleRow = typeof mockRules.$inferInsert;

export interface MockRuleWithEndpoint {
  rule: MockRuleRow;
  endpointSlug: string;
}

@Injectable()
export class MockRulesRepository {
  constructor(@Inject(DRIZZLE_DB) private readonly db: DrizzleDb) {}

  async listByEndpoint(endpointId: string): Promise<MockRuleRow[]> {
    return this.db
      .select()
      .from(mockRules)
      .where(eq(mockRules.endpointId, endpointId))
      .orderBy(asc(mockRules.priority), asc(mockRules.createdAt));
  }

  async listActiveByEndpointSlug(slug: string): Promise<MockRuleRow[]> {
    const rows = await this.db
      .select({ rule: mockRules })
      .from(mockRules)
      .innerJoin(endpoints, eq(mockRules.endpointId, endpoints.id))
      .where(and(eq(endpoints.slug, slug), eq(mockRules.isActive, true)))
      .orderBy(asc(mockRules.priority), asc(mockRules.createdAt));

    return rows.map((row) => row.rule);
  }

  async findByIdInWorkspace(
    ruleId: string,
    workspaceId: string,
  ): Promise<MockRuleWithEndpoint | null> {
    const rows = await this.db
      .select({
        rule: mockRules,
        endpointSlug: endpoints.slug,
      })
      .from(mockRules)
      .innerJoin(endpoints, eq(mockRules.endpointId, endpoints.id))
      .where(and(eq(mockRules.id, ruleId), eq(endpoints.workspaceId, workspaceId)))
      .limit(1);

    return rows[0] ?? null;
  }

  async create(input: NewMockRuleRow): Promise<MockRuleRow> {
    const rows = await this.db.insert(mockRules).values(input).returning();
    const created = rows[0];
    if (!created) {
      throw new Error('Failed to insert mock rule');
    }
    return created;
  }

  async update(
    ruleId: string,
    patch: Partial<
      Pick<
        NewMockRuleRow,
        | 'name'
        | 'priority'
        | 'isActive'
        | 'matchMethod'
        | 'matchPath'
        | 'matchHeaders'
        | 'statusCode'
        | 'responseHeaders'
        | 'responseBody'
        | 'delayMs'
      >
    >,
  ): Promise<MockRuleRow | null> {
    const rows = await this.db
      .update(mockRules)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(mockRules.id, ruleId))
      .returning();
    return rows[0] ?? null;
  }

  async delete(ruleId: string): Promise<boolean> {
    const rows = await this.db
      .delete(mockRules)
      .where(eq(mockRules.id, ruleId))
      .returning({ id: mockRules.id });
    return rows.length > 0;
  }
}
