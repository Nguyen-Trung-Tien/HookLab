import { z } from 'zod';
import { HttpMethodSchema } from './common';

export const REPLAY_STATUSES = {
  PENDING: 'PENDING',
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
} as const;

export const ReplayStatusSchema = z.enum([
  REPLAY_STATUSES.PENDING,
  REPLAY_STATUSES.SUCCESS,
  REPLAY_STATUSES.FAILED,
]);
export type ReplayStatus = z.infer<typeof ReplayStatusSchema>;

export const ReplayRequestSchema = z.object({
  targetUrl: z
    .string()
    .url()
    .refine((url) => url.startsWith('http://') || url.startsWith('https://'), {
      message: 'targetUrl must start with http:// or https://',
    }),
  method: HttpMethodSchema.optional(),
  headers: z.record(z.string()).optional(),
  body: z.string().nullable().optional(),
});
export type ReplayRequestDto = z.infer<typeof ReplayRequestSchema>;

export const ReplayLogDtoSchema = z.object({
  id: z.string().uuid(),
  capturedRequestId: z.string().uuid(),
  triggeredBy: z.string().uuid().nullable(),
  targetUrl: z.string(),
  requestMethod: z.string(),
  requestHeaders: z.record(z.string()),
  requestBody: z.string().nullable(),
  status: ReplayStatusSchema,
  responseStatus: z.number().int().nullable(),
  responseHeaders: z.record(z.string()).nullable(),
  responseBody: z.string().nullable(),
  attemptCount: z.number().int(),
  durationMs: z.number().int().nullable(),
  errorMessage: z.string().nullable(),
  createdAt: z.string().datetime(),
});
export type ReplayLogDto = z.infer<typeof ReplayLogDtoSchema>;
