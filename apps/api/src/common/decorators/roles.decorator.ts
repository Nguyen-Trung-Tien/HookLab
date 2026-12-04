import { SetMetadata } from '@nestjs/common';
import type { WorkspaceRole } from '@hooklab/shared';

export const ROLES_KEY = 'hooklab_roles';
export const Roles = (...roles: WorkspaceRole[]) => SetMetadata(ROLES_KEY, roles);
