import { Controller, Get } from '@nestjs/common';
import type { AuthMeDto } from '@hooklab/shared';
import { CurrentActor, type RequestActor } from '../../common/decorators/current-actor.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('auth')
export class AuthController {
  @Roles('OWNER', 'EDITOR', 'VIEWER')
  @Get('me')
  getMe(@CurrentActor() actor: RequestActor): AuthMeDto {
    return {
      user: actor.user,
      workspace: actor.workspace,
      role: actor.role,
    };
  }
}
