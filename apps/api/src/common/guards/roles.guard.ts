import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ERROR_CODES, type WorkspaceRole } from '@hooklab/shared';
import type { AuthenticatedFastifyRequest } from '../decorators/current-actor.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AppException } from '../exceptions/app.exception';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<WorkspaceRole[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedFastifyRequest>();
    const actor = request.actor;

    if (!actor) {
      throw new AppException(
        ERROR_CODES.UNAUTHORIZED,
        HttpStatus.UNAUTHORIZED,
        'Authentication required.',
      );
    }

    if (!requiredRoles.includes(actor.role)) {
      throw new AppException(
        ERROR_CODES.FORBIDDEN,
        HttpStatus.FORBIDDEN,
        `Role ${actor.role} is not authorized to perform this action.`,
        { requiredRoles, currentRole: actor.role },
      );
    }

    return true;
  }
}
