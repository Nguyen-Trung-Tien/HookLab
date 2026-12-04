import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  CreateEndpointSchema,
  UpdateEndpointSchema,
  type CreateEndpointDto,
  type EndpointDto,
  type UpdateEndpointDto,
} from '@hooklab/shared';
import { CurrentActor, type RequestActor } from '../../common/decorators/current-actor.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { EndpointsService } from './endpoints.service';

@Controller('endpoints')
export class EndpointsController {
  constructor(private readonly endpointsService: EndpointsService) {}

  @Roles('OWNER', 'EDITOR', 'VIEWER')
  @Get()
  async list(
    @CurrentActor() actor: RequestActor,
    @Query('workspaceId') workspaceId?: string,
  ): Promise<EndpointDto[]> {
    const targetWorkspaceId = workspaceId ?? actor.workspace.id;
    return this.endpointsService.list(targetWorkspaceId);
  }

  @Roles('OWNER', 'EDITOR')
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentActor() actor: RequestActor,
    @Body(new ZodValidationPipe(CreateEndpointSchema)) body: CreateEndpointDto,
  ): Promise<EndpointDto> {
    return this.endpointsService.create(actor.workspace.id, actor.user.id, body);
  }

  @Roles('OWNER', 'EDITOR', 'VIEWER')
  @Get(':id')
  async getOne(
    @CurrentActor() actor: RequestActor,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<EndpointDto> {
    return this.endpointsService.getById(id, actor.workspace.id);
  }

  @Roles('OWNER', 'EDITOR')
  @Patch(':id')
  async update(
    @CurrentActor() actor: RequestActor,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(UpdateEndpointSchema)) body: UpdateEndpointDto,
  ): Promise<EndpointDto> {
    return this.endpointsService.update(id, actor.workspace.id, body);
  }

  @Roles('OWNER')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentActor() actor: RequestActor,
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<void> {
    await this.endpointsService.remove(id, actor.workspace.id);
  }
}
