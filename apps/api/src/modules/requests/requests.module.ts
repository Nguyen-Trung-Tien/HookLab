import { Module } from '@nestjs/common';
import { EndpointsModule } from '../endpoints/endpoints.module';
import { RequestsController } from './requests.controller';
import { RequestsRepository } from './requests.repository';
import { RequestsService } from './requests.service';
import { RetentionService } from './retention.service';

@Module({
  imports: [EndpointsModule],
  controllers: [RequestsController],
  providers: [RequestsRepository, RequestsService, RetentionService],
  exports: [RequestsRepository, RequestsService],
})
export class RequestsModule {}
