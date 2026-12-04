import { Module } from '@nestjs/common';
import { EndpointsModule } from '../endpoints/endpoints.module';
import { MockRulesModule } from '../mock-rules/mock-rules.module';
import { RequestsModule } from '../requests/requests.module';
import { SseModule } from '../sse/sse.module';
import { IngestController } from './ingest.controller';
import { IngestService } from './ingest.service';

@Module({
  imports: [EndpointsModule, MockRulesModule, RequestsModule, SseModule],
  controllers: [IngestController],
  providers: [IngestService],
})
export class IngestModule {}
