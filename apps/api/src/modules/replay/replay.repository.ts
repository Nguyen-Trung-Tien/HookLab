import { Inject, Injectable } from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import { DRIZZLE_DB, type DrizzleDb } from '../../db';
import { replayLogs } from '../../db/schema';

export type ReplayLogRow = typeof replayLogs.$inferSelect;
export type NewReplayLogRow = typeof replayLogs.$inferInsert;

@Injectable()
export class ReplayRepository {
  constructor(@Inject(DRIZZLE_DB) private readonly db: DrizzleDb) {}

  async createLog(input: NewReplayLogRow): Promise<ReplayLogRow> {
    const rows = await this.db.insert(replayLogs).values(input).returning();
    const created = rows[0];
    if (!created) {
      throw new Error('Failed to insert replay log');
    }
    return created;
  }

  async listByCapturedRequestId(capturedRequestId: string): Promise<ReplayLogRow[]> {
    return this.db
      .select()
      .from(replayLogs)
      .where(eq(replayLogs.capturedRequestId, capturedRequestId))
      .orderBy(desc(replayLogs.createdAt));
  }
}
