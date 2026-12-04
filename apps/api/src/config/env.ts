import 'dotenv/config';
import { z } from 'zod';

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .refine(
      (val) => val.startsWith('postgres://') || val.startsWith('postgresql://'),
      'DATABASE_URL must be a valid PostgreSQL connection string',
    ),
  ALLOWED_ORIGINS: z.string().min(1).default('http://localhost:3000'),
  ALLOW_LOCAL_REPLAY: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  RETENTION_DAYS: z.coerce.number().int().min(1).max(365).default(7),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function validateEnv(): AppEnv {
  const parsed = EnvSchema.safeParse({
    ...process.env,
    ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS ?? process.env.CORS_ORIGIN,
  });
  if (!parsed.success) {
    console.error('❌ Invalid environment variables in apps/api:');
    for (const issue of parsed.error.issues) {
      console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exit(1);
  }
  return parsed.data;
}

export const env: AppEnv = validateEnv();
