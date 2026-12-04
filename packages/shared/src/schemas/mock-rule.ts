import { z } from 'zod';
import { HttpMethodSchema } from './common';

export const CreateMockRuleSchema = z.object({
  name: z.string().trim().min(1).max(120),
  priority: z.number().int().min(0).max(9999).default(100),
  isActive: z.boolean().default(true),
  matchMethod: HttpMethodSchema.nullable().optional(),
  matchPath: z.string().trim().max(255).nullable().optional(),
  matchHeaders: z.record(z.string()).default({}),
  statusCode: z.number().int().min(100).max(599).default(200),
  responseHeaders: z.record(z.string()).default({}),
  responseBody: z.string().default(''),
  delayMs: z.number().int().min(0).max(10000).default(0),
});
export type CreateMockRuleDto = z.infer<typeof CreateMockRuleSchema>;

export const UpdateMockRuleSchema = CreateMockRuleSchema.partial();
export type UpdateMockRuleDto = z.infer<typeof UpdateMockRuleSchema>;

export const MockRuleDtoSchema = z.object({
  id: z.string().uuid(),
  endpointId: z.string().uuid(),
  name: z.string(),
  priority: z.number().int(),
  isActive: z.boolean(),
  matchMethod: z.string().nullable(),
  matchPath: z.string().nullable(),
  matchHeaders: z.record(z.string()),
  statusCode: z.number().int(),
  responseHeaders: z.record(z.string()),
  responseBody: z.string(),
  delayMs: z.number().int(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type MockRuleDto = z.infer<typeof MockRuleDtoSchema>;
