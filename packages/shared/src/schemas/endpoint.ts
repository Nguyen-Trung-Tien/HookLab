import { z } from 'zod';

export const EndpointSlugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9-]{3,64}$/, 'Slug must be 3-64 lowercase alphanumeric or hyphen chars');

export const CreateEndpointSchema = z.object({
  name: z.string().trim().min(1).max(120),
  slug: EndpointSlugSchema,
  description: z.string().max(1000).optional(),
});
export type CreateEndpointDto = z.infer<typeof CreateEndpointSchema>;

export const UpdateEndpointSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().max(1000).nullable().optional(),
  isActive: z.boolean().optional(),
});
export type UpdateEndpointDto = z.infer<typeof UpdateEndpointSchema>;

export const EndpointDtoSchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
  createdBy: z.string().uuid().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type EndpointDto = z.infer<typeof EndpointDtoSchema>;
