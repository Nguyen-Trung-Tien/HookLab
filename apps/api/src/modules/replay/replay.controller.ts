import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import {
  ReplayRequestSchema,
  type ReplayLogDto,
  type ReplayRequestDto,
} from '@hooklab/shared';
import { CurrentActor, type RequestActor } from '../../common/decorators/current-actor.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ReplayService } from './replay.service';

@Controller('requests')
export class ReplayController {
  constructor(private readonly replayService: ReplayService) {}

  @Roles('OWNER', 'EDITOR')
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post(':id/replay')
  @HttpCode(HttpStatus.CREATED)
  async replay(
    @CurrentActor() actor: RequestActor,
    @Param('id', new ParseUUIDPipe()) requestId: string,
    @Body(new ZodValidationPipe(ReplayRequestSchema)) body: ReplayRequestDto,
  ): Promise<ReplayLogDto> {
    return this.replayService.replay(
      requestId,
      actor.workspace.id,
      actor.user.id,
      body,
    );
  }

  @Roles('OWNER', 'EDITOR', 'VIEWER')
  @Get(':id/replays')
  async listLogs(
    @CurrentActor() actor: RequestActor,
    @Param('id', new ParseUUIDPipe()) requestId: string,
  ): Promise<ReplayLogDto[]> {
    return this.replayService.listLogs(requestId, actor.workspace.id);
  }
}
