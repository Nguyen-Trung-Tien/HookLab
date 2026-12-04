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
} from '@nestjs/common';
import {
  CreateMockRuleSchema,
  UpdateMockRuleSchema,
  type CreateMockRuleDto,
  type MockRuleDto,
  type UpdateMockRuleDto,
} from '@hooklab/shared';
import { CurrentActor, type RequestActor } from '../../common/decorators/current-actor.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { MockRulesService } from './mock-rules.service';

@Controller()
export class MockRulesController {
  constructor(private readonly mockRulesService: MockRulesService) {}

  @Roles('OWNER', 'EDITOR', 'VIEWER')
  @Get('endpoints/:id/rules')
  async list(
    @CurrentActor() actor: RequestActor,
    @Param('id', new ParseUUIDPipe()) endpointId: string,
  ): Promise<MockRuleDto[]> {
    return this.mockRulesService.listByEndpoint(endpointId, actor.workspace.id);
  }

  @Roles('OWNER', 'EDITOR')
  @Post('endpoints/:id/rules')
  @HttpCode(HttpStatus.CREATED)
  async create(
    @CurrentActor() actor: RequestActor,
    @Param('id', new ParseUUIDPipe()) endpointId: string,
    @Body(new ZodValidationPipe(CreateMockRuleSchema)) body: CreateMockRuleDto,
  ): Promise<MockRuleDto> {
    return this.mockRulesService.create(endpointId, actor.workspace.id, body);
  }

  @Roles('OWNER', 'EDITOR')
  @Patch('rules/:ruleId')
  async update(
    @CurrentActor() actor: RequestActor,
    @Param('ruleId', new ParseUUIDPipe()) ruleId: string,
    @Body(new ZodValidationPipe(UpdateMockRuleSchema)) body: UpdateMockRuleDto,
  ): Promise<MockRuleDto> {
    return this.mockRulesService.update(ruleId, actor.workspace.id, body);
  }

  @Roles('OWNER', 'EDITOR')
  @Delete('rules/:ruleId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @CurrentActor() actor: RequestActor,
    @Param('ruleId', new ParseUUIDPipe()) ruleId: string,
  ): Promise<void> {
    await this.mockRulesService.remove(ruleId, actor.workspace.id);
  }
}
