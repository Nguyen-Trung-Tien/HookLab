import { z } from 'zod';

const WebEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z
    .string()
    .url('NEXT_PUBLIC_API_URL must be a valid URL')
    .default('http://localhost:3001')
    .transform((url) => url.replace(/\/+$/, '')),
});

const parsed = WebEnvSchema.safeParse({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
});

if (!parsed.success) {
  console.error('❌ Invalid environment variables in apps/web:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  if (typeof process !== 'undefined' && typeof process.exit === 'function') {
    process.exit(1);
  }
  throw new Error('Invalid environment variables in apps/web');
}

export const webEnv = parsed.data;
