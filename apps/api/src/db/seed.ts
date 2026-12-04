import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { env } from '../config/env';
import * as schema from './schema';

export const SEED_IDS = {
  OWNER_USER: '00000000-0000-4000-8000-000000000001',
  EDITOR_USER: '00000000-0000-4000-8000-000000000002',
  VIEWER_USER: '00000000-0000-4000-8000-000000000003',
  DEFAULT_WORKSPACE: '00000000-0000-4000-8000-000000000010',
  STRIPE_ENDPOINT: '00000000-0000-4000-8000-000000000101',
  GITHUB_ENDPOINT: '00000000-0000-4000-8000-000000000102',
  STRIPE_RULE: '00000000-0000-4000-8000-000000000201',
  GITHUB_RULE: '00000000-0000-4000-8000-000000000202',
} as const;

async function runSeed(): Promise<void> {
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  const db = drizzle(pool, { schema });

  console.log('🌱 Seeding HookLab database...');

  await db.transaction(async (tx) => {
    await tx
      .insert(schema.users)
      .values([
        {
          id: SEED_IDS.OWNER_USER,
          email: 'owner@hooklab.dev',
          name: 'Minh Owner',
          avatarUrl: null,
        },
        {
          id: SEED_IDS.EDITOR_USER,
          email: 'editor@hooklab.dev',
          name: 'Lan Editor',
          avatarUrl: null,
        },
        {
          id: SEED_IDS.VIEWER_USER,
          email: 'viewer@hooklab.dev',
          name: 'Huy Viewer',
          avatarUrl: null,
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(schema.workspaces)
      .values({
        id: SEED_IDS.DEFAULT_WORKSPACE,
        name: 'HookLab Default',
        slug: 'default',
      })
      .onConflictDoNothing();

    await tx
      .insert(schema.workspaceMembers)
      .values([
        {
          workspaceId: SEED_IDS.DEFAULT_WORKSPACE,
          userId: SEED_IDS.OWNER_USER,
          role: 'OWNER',
        },
        {
          workspaceId: SEED_IDS.DEFAULT_WORKSPACE,
          userId: SEED_IDS.EDITOR_USER,
          role: 'EDITOR',
        },
        {
          workspaceId: SEED_IDS.DEFAULT_WORKSPACE,
          userId: SEED_IDS.VIEWER_USER,
          role: 'VIEWER',
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(schema.endpoints)
      .values([
        {
          id: SEED_IDS.STRIPE_ENDPOINT,
          workspaceId: SEED_IDS.DEFAULT_WORKSPACE,
          name: 'Stripe Webhooks',
          slug: 'stripe-webhooks',
          description: 'Receives Stripe payment_intent & invoice events',
          isActive: true,
          createdBy: SEED_IDS.OWNER_USER,
        },
        {
          id: SEED_IDS.GITHUB_ENDPOINT,
          workspaceId: SEED_IDS.DEFAULT_WORKSPACE,
          name: 'GitHub Events',
          slug: 'github-events',
          description: 'Receives GitHub push & pull_request webhooks',
          isActive: true,
          createdBy: SEED_IDS.EDITOR_USER,
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(schema.mockRules)
      .values([
        {
          id: SEED_IDS.STRIPE_RULE,
          endpointId: SEED_IDS.STRIPE_ENDPOINT,
          name: 'Acknowledge Stripe Event',
          priority: 10,
          isActive: true,
          matchMethod: 'POST',
          matchPath: null,
          matchHeaders: {},
          statusCode: 200,
          responseHeaders: { 'content-type': 'application/json' },
          responseBody: JSON.stringify({ received: true, provider: 'stripe' }),
          delayMs: 0,
        },
        {
          id: SEED_IDS.GITHUB_RULE,
          endpointId: SEED_IDS.GITHUB_ENDPOINT,
          name: 'Simulate Slow GitHub Ack',
          priority: 100,
          isActive: true,
          matchMethod: 'POST',
          matchPath: null,
          matchHeaders: {},
          statusCode: 202,
          responseHeaders: { 'content-type': 'application/json' },
          responseBody: JSON.stringify({ accepted: true }),
          delayMs: 150,
        },
      ])
      .onConflictDoNothing();
  });

  console.log('✅ Seed completed successfully.');
  await pool.end();
}

if (require.main === module) {
  runSeed().catch((err: unknown) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
  });
}
