import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { DRIZZLE_DB, type DrizzleDb } from '../../db';
import { endpoints } from '../../db/schema';

export type EndpointRow = typeof endpoints.$inferSelect;
export type NewEndpointRow = typeof endpoints.$inferInsert;

@Injectable()
export class EndpointsRepository {
  constructor(@Inject(DRIZZLE_DB) private readonly db: DrizzleDb) {}

  async listByWorkspace(workspaceId: string): Promise<EndpointRow[]> {
    return this.db
      .select()
      .from(endpoints)
      .where(eq(endpoints.workspaceId, workspaceId))
      .orderBy(desc(endpoints.createdAt));
  }

  async findByIdInWorkspace(id: string, workspaceId: string): Promise<EndpointRow | null> {
    const rows = await this.db
      .select()
      .from(endpoints)
      .where(and(eq(endpoints.id, id), eq(endpoints.workspaceId, workspaceId)))
      .limit(1);
    return rows[0] ?? null;
  }

  async findBySlug(slug: string): Promise<EndpointRow | null> {
    const rows = await this.db
      .select()
      .from(endpoints)
      .where(eq(endpoints.slug, slug))
      .limit(1);
    return rows[0] ?? null;
  }

  async create(input: NewEndpointRow): Promise<EndpointRow> {
    const rows = await this.db.insert(endpoints).values(input).returning();
    const created = rows[0];
    if (!created) {
      throw new Error('Failed to insert endpoint');
    }
    return created;
  }

  async updateInWorkspace(
    id: string,
    workspaceId: string,
    patch: Partial<Pick<NewEndpointRow, 'name' | 'description' | 'isActive' | 'updatedAt'>>,
  ): Promise<EndpointRow | null> {
    const rows = await this.db
      .update(endpoints)
      .set({ ...patch, updatedAt: new Date() })
      .where(and(eq(endpoints.id, id), eq(endpoints.workspaceId, workspaceId)))
      .returning();
    return rows[0] ?? null;
  }

  async deleteInWorkspace(id: string, workspaceId: string): Promise<EndpointRow | null> {
    const rows = await this.db
      .delete(endpoints)
      .where(and(eq(endpoints.id, id), eq(endpoints.workspaceId, workspaceId)))
      .returning();
    return rows[0] ?? null;
  }
}
