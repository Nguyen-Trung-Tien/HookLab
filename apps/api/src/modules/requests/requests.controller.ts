import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ListRequestsQuerySchema,
  type CapturedRequestDetailDto,
  type CapturedRequestSummaryDto,
  type ListRequestsQuery,
  type PaginatedResponse,
} from '@hooklab/shared';
import { CurrentActor, type RequestActor } from '../../common/decorators/current-actor.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { RequestsService } from './requests.service';

@Controller()
export class RequestsController {
  constructor(private readonly requestsService: RequestsService) {}

  @Roles('OWNER', 'EDITOR', 'VIEWER')
  @Get('endpoints/:id/requests')
  async list(
    @CurrentActor() actor: RequestActor,
    @Param('id', new ParseUUIDPipe()) endpointId: string,
    @Query(new ZodValidationPipe(ListRequestsQuerySchema)) query: ListRequestsQuery,
  ): Promise<PaginatedResponse<CapturedRequestSummaryDto>> {
    return this.requestsService.listByEndpoint(endpointId, actor.workspace.id, query);
  }

  @Roles('OWNER', 'EDITOR', 'VIEWER')
  @Get('requests/:id')
  async getOne(
    @CurrentActor() actor: RequestActor,
    @Param('id', new ParseUUIDPipe()) requestId: string,
  ): Promise<CapturedRequestDetailDto> {
    return this.requestsService.getById(requestId, actor.workspace.id);
  }

  @Roles('OWNER')
  @Delete('endpoints/:id/requests')
  @HttpCode(HttpStatus.NO_CONTENT)
  async clear(
    @CurrentActor() actor: RequestActor,
    @Param('id', new ParseUUIDPipe()) endpointId: string,
  ): Promise<void> {
    await this.requestsService.clearByEndpoint(endpointId, actor.workspace.id);
  }
}
