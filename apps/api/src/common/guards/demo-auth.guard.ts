import { CanActivate, ExecutionContext, HttpStatus, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { and, eq } from 'drizzle-orm';
import {
  ERROR_CODES,
  WORKSPACE_ROLES,
  WorkspaceRoleSchema,
  type WorkspaceRole,
} from '@hooklab/shared';
import { DRIZZLE_DB, type DrizzleDb } from '../../db';
import { users, workspaceMembers, workspaces } from '../../db/schema';
import { SEED_IDS } from '../../db/seed';
import { env } from '../../config/env';
import type { AuthenticatedFastifyRequest } from '../decorators/current-actor.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { AppException } from '../exceptions/app.exception';

const ROLE_EMAIL_MAP: Record<WorkspaceRole, string> = {
  OWNER: 'owner@hooklab.dev',
  EDITOR: 'editor@hooklab.dev',
  VIEWER: 'viewer@hooklab.dev',
};

@Injectable()
export class DemoAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(DRIZZLE_DB) private readonly db: DrizzleDb,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedFastifyRequest>();
    const rawRole = request.headers['x-demo-role'];
    const roleHeader = Array.isArray(rawRole) ? rawRole[0] : rawRole;

    let resolvedRole: WorkspaceRole;
    if (!roleHeader) {
      if (env.NODE_ENV === 'production') {
        throw new AppException(
          ERROR_CODES.UNAUTHORIZED,
          HttpStatus.UNAUTHORIZED,
          'Header x-demo-role is required.',
        );
      }
      resolvedRole = WORKSPACE_ROLES.OWNER;
    } else {
      const parsed = WorkspaceRoleSchema.safeParse(roleHeader.toUpperCase());
      if (!parsed.success) {
        throw new AppException(
          ERROR_CODES.UNAUTHORIZED,
          HttpStatus.UNAUTHORIZED,
          'Invalid x-demo-role header value.',
          { received: roleHeader },
        );
      }
      resolvedRole = parsed.data;
    }

    const rawWorkspaceId = request.headers['x-workspace-id'];
    const workspaceId =
      (Array.isArray(rawWorkspaceId) ? rawWorkspaceId[0] : rawWorkspaceId) ??
      SEED_IDS.DEFAULT_WORKSPACE;

    const targetEmail = ROLE_EMAIL_MAP[resolvedRole];

    const rows = await this.db
      .select({
        user: users,
        workspace: workspaces,
        memberRole: workspaceMembers.role,
      })
      .from(workspaceMembers)
      .innerJoin(users, eq(workspaceMembers.userId, users.id))
      .innerJoin(workspaces, eq(workspaceMembers.workspaceId, workspaces.id))
      .where(and(eq(workspaces.id, workspaceId), eq(users.email, targetEmail)))
      .limit(1);

    const record = rows[0];
    if (!record) {
      throw new AppException(
        ERROR_CODES.UNAUTHORIZED,
        HttpStatus.UNAUTHORIZED,
        'Demo actor or workspace not found. Ensure database seed has been executed.',
      );
    }

    request.actor = {
      user: {
        id: record.user.id,
        email: record.user.email,
        name: record.user.name,
        avatarUrl: record.user.avatarUrl,
        createdAt: record.user.createdAt.toISOString(),
        updatedAt: record.user.updatedAt.toISOString(),
      },
      workspace: {
        id: record.workspace.id,
        name: record.workspace.name,
        slug: record.workspace.slug,
        createdAt: record.workspace.createdAt.toISOString(),
        updatedAt: record.workspace.updatedAt.toISOString(),
      },
      role: record.memberRole,
    };

    return true;
  }
}
