import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

export const workspaceRoleEnum = pgEnum('workspace_role', ['OWNER', 'EDITOR', 'VIEWER']);
export const replayStatusEnum = pgEnum('replay_status', ['PENDING', 'SUCCESS', 'FAILED']);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  name: varchar('name', { length: 120 }).notNull(),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const workspaces = pgTable('workspaces', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 120 }).notNull(),
  slug: varchar('slug', { length: 64 }).notNull().unique(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const workspaceMembers = pgTable(
  'workspace_members',
  {
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    role: workspaceRoleEnum('role').notNull().default('VIEWER'),
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.userId] })],
);

export const endpoints = pgTable(
  'endpoints',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workspaceId: uuid('workspace_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    slug: varchar('slug', { length: 64 }).notNull().unique(),
    description: text('description'),
    isActive: boolean('is_active').notNull().default(true),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('idx_endpoints_workspace_id').on(table.workspaceId)],
);

export const mockRules = pgTable(
  'mock_rules',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    endpointId: uuid('endpoint_id')
      .notNull()
      .references(() => endpoints.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 120 }).notNull(),
    priority: integer('priority').notNull().default(100),
    isActive: boolean('is_active').notNull().default(true),
    matchMethod: varchar('match_method', { length: 16 }),
    matchPath: varchar('match_path', { length: 255 }),
    matchHeaders: jsonb('match_headers')
      .$type<Record<string, string>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    statusCode: integer('status_code').notNull().default(200),
    responseHeaders: jsonb('response_headers')
      .$type<Record<string, string>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    responseBody: text('response_body').notNull().default(''),
    delayMs: integer('delay_ms').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check('chk_mock_rules_delay_ms', sql`${table.delayMs} >= 0 AND ${table.delayMs} <= 10000`),
    index('idx_mock_rules_endpoint_priority')
      .on(table.endpointId, table.priority, table.createdAt)
      .where(sql`${table.isActive} = true`),
  ],
);

export const capturedRequests = pgTable(
  'captured_requests',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    endpointId: uuid('endpoint_id')
      .notNull()
      .references(() => endpoints.id, { onDelete: 'cascade' }),
    method: varchar('method', { length: 16 }).notNull(),
    path: text('path').notNull(),
    queryParams: jsonb('query_params')
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    headers: jsonb('headers')
      .$type<Record<string, string>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    bodyRaw: text('body_raw'),
    bodyJson: jsonb('body_json').$type<unknown | null>(),
    bodySizeBytes: integer('body_size_bytes').notNull().default(0),
    sourceIp: varchar('source_ip', { length: 64 }),
    matchedRuleId: uuid('matched_rule_id').references(() => mockRules.id, {
      onDelete: 'set null',
    }),
    responseStatus: integer('response_status').notNull(),
    latencyMs: integer('latency_ms').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    index('idx_captured_requests_cursor').on(
      table.endpointId,
      sql`${table.createdAt} DESC`,
      sql`${table.id} DESC`,
    ),
    index('idx_captured_requests_body_json_gin')
      .using('gin', sql`${table.bodyJson} jsonb_path_ops`)
      .where(sql`${table.bodyJson} IS NOT NULL`),
    index('idx_captured_requests_expires_at').on(table.expiresAt),
  ],
);

export const replayLogs = pgTable(
  'replay_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    capturedRequestId: uuid('captured_request_id')
      .notNull()
      .references(() => capturedRequests.id, { onDelete: 'cascade' }),
    triggeredBy: uuid('triggered_by').references(() => users.id, { onDelete: 'set null' }),
    targetUrl: text('target_url').notNull(),
    requestMethod: varchar('request_method', { length: 16 }).notNull(),
    requestHeaders: jsonb('request_headers')
      .$type<Record<string, string>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    requestBody: text('request_body'),
    status: replayStatusEnum('status').notNull().default('PENDING'),
    responseStatus: integer('response_status'),
    responseHeaders: jsonb('response_headers').$type<Record<string, string> | null>(),
    responseBody: text('response_body'),
    attemptCount: integer('attempt_count').notNull().default(1),
    durationMs: integer('duration_ms'),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_replay_logs_captured_request_id').on(
      table.capturedRequestId,
      sql`${table.createdAt} DESC`,
    ),
  ],
);
