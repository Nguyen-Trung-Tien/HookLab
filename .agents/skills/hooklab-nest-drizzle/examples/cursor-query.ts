import { and, desc, eq, lt, or, sql } from 'drizzle-orm';

export interface CursorToken {
  createdAt: Date;
  id: string;
}

export function buildCursorCondition(
  table: { createdAt: any; id: any },
  cursor?: CursorToken,
) {
  if (!cursor) return undefined;
  return or(
    lt(table.createdAt, cursor.createdAt),
    and(eq(table.createdAt, cursor.createdAt), lt(table.id, cursor.id)),
  );
}

export function buildJsonbContainmentCondition(
  bodyJsonCol: any,
  jsonFilter: Record<string, unknown>,
) {
  return sql`${bodyJsonCol} @> ${JSON.stringify(jsonFilter)}::jsonb`;
}

export const DEFAULT_ORDER = (table: { createdAt: any; id: any }) => [
  desc(table.createdAt),
  desc(table.id),
];
