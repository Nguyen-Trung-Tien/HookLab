import { z } from 'zod';
import { CursorPaginationQuerySchema, HttpMethodSchema } from './common';

export const ListRequestsQuerySchema = CursorPaginationQuerySchema.extend({
  method: HttpMethodSchema.optional(),
  status: z.coerce.number().int().min(100).max(599).optional(),
  q: z.string().trim().max(255).optional(),
  jsonQuery: z.string().trim().max(500).optional(),
});
export type ListRequestsQuery = z.infer<typeof ListRequestsQuerySchema>;

export const CapturedRequestSummaryDtoSchema = z.object({
  id: z.string().uuid(),
  endpointId: z.string().uuid(),
  method: z.string(),
  path: z.string(),
  matchedRuleId: z.string().uuid().nullable(),
  responseStatus: z.number().int(),
  latencyMs: z.number().int(),
  bodySizeBytes: z.number().int(),
  sourceIp: z.string().nullable(),
  createdAt: z.string().datetime(),
});
export type CapturedRequestSummaryDto = z.infer<typeof CapturedRequestSummaryDtoSchema>;

export const CapturedRequestDetailDtoSchema = CapturedRequestSummaryDtoSchema.extend({
  queryParams: z.record(z.unknown()),
  headers: z.record(z.string()),
  bodyRaw: z.string().nullable(),
  bodyJson: z.unknown().nullable(),
  expiresAt: z.string().datetime(),
});
export type CapturedRequestDetailDto = z.infer<typeof CapturedRequestDetailDtoSchema>;
