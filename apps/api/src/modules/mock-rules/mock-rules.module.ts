import { Module } from '@nestjs/common';
import { EndpointsModule } from '../endpoints/endpoints.module';
import { MockRulesController } from './mock-rules.controller';
import { MockRulesRepository } from './mock-rules.repository';
import { MockRulesService } from './mock-rules.service';

@Module({
  imports: [EndpointsModule],
  controllers: [MockRulesController],
  providers: [MockRulesRepository, MockRulesService],
  exports: [MockRulesService],
})
export class MockRulesModule {}
