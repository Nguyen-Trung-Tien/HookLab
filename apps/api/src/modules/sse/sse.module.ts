import { Module } from '@nestjs/common';
import { EndpointsModule } from '../endpoints/endpoints.module';
import { SseController } from './sse.controller';
import { SseHubService } from './sse-hub.service';

@Module({
  imports: [EndpointsModule],
  controllers: [SseController],
  providers: [SseHubService],
  exports: [SseHubService],
})
export class SseModule {}
