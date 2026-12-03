import { z } from 'zod';

export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  ENDPOINT_INACTIVE: 'ENDPOINT_INACTIVE',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  SSRF_BLOCKED: 'SSRF_BLOCKED',
  REPLAY_TARGET_ERROR: 'REPLAY_TARGET_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export const WorkspaceRoleSchema = z.enum(['OWNER', 'EDITOR', 'VIEWER']);
export type WorkspaceRole = z.infer<typeof WorkspaceRoleSchema>;

export const CreateEndpointSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{3,64}$/, 'Slug must be 3-64 lowercase alphanumeric or hyphen chars'),
  description: z.string().max(1000).optional(),
});
export type CreateEndpointDto = z.infer<typeof CreateEndpointSchema>;
