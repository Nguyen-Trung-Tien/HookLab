import { createParamDecorator, ExecutionContext, HttpStatus } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { ERROR_CODES, type UserDto, type WorkspaceDto, type WorkspaceRole } from '@hooklab/shared';
import { AppException } from '../exceptions/app.exception';

export interface RequestActor {
  user: UserDto;
  workspace: WorkspaceDto;
  role: WorkspaceRole;
}

export interface AuthenticatedFastifyRequest extends FastifyRequest {
  actor?: RequestActor;
}

export const CurrentActor = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestActor => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedFastifyRequest>();
    if (!request.actor) {
      throw new AppException(
        ERROR_CODES.UNAUTHORIZED,
        HttpStatus.UNAUTHORIZED,
        'Missing actor context on request.',
      );
    }
    return request.actor;
  },
);
