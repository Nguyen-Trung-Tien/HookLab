import {
  Controller,
  Headers,
  MessageEvent,
  Param,
  ParseUUIDPipe,
  Res,
  Sse,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import type { Observable } from 'rxjs';
import { CurrentActor, type RequestActor } from '../../common/decorators/current-actor.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { EndpointsService } from '../endpoints/endpoints.service';
import { SseHubService } from './sse-hub.service';

@Controller('stream')
export class SseController {
  constructor(
    private readonly sseHub: SseHubService,
    private readonly endpointsService: EndpointsService,
  ) {}

  @Roles('OWNER', 'EDITOR', 'VIEWER')
  @Sse('endpoints/:id')
  async streamEndpoint(
    @CurrentActor() actor: RequestActor,
    @Param('id', new ParseUUIDPipe()) endpointId: string,
    @Headers('last-event-id') lastEventId: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<Observable<MessageEvent>> {
    await this.endpointsService.getById(endpointId, actor.workspace.id);

    reply.header('Content-Type', 'text/event-stream');
    reply.header('Cache-Control', 'no-cache, no-transform');
    reply.header('Connection', 'keep-alive');
    reply.header('X-Accel-Buffering', 'no');

    return this.sseHub.subscribe(endpointId, lastEventId);
  }
}
