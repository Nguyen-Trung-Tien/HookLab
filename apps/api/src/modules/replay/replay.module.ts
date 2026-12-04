import { Module } from '@nestjs/common';
import { RequestsModule } from '../requests/requests.module';
import { ReplayController } from './replay.controller';
import { ReplayRepository } from './replay.repository';
import { ReplayService } from './replay.service';
import { SsrfGuardService } from './ssrf-guard.service';

@Module({
  imports: [RequestsModule],
  controllers: [ReplayController],
  providers: [SsrfGuardService, ReplayRepository, ReplayService],
  exports: [SsrfGuardService],
})
export class ReplayModule {}
