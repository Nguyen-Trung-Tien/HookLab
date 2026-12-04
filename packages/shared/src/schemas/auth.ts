import { z } from 'zod';
import { WorkspaceRoleSchema } from '../rbac';

export const UserDtoSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string(),
  avatarUrl: z.string().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type UserDto = z.infer<typeof UserDtoSchema>;

export const WorkspaceDtoSchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  slug: z.string(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type WorkspaceDto = z.infer<typeof WorkspaceDtoSchema>;

export const AuthMeDtoSchema = z.object({
  user: UserDtoSchema,
  workspace: WorkspaceDtoSchema,
  role: WorkspaceRoleSchema,
});
export type AuthMeDto = z.infer<typeof AuthMeDtoSchema>;
