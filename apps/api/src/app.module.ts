import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { DemoAuthGuard } from './common/guards/demo-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { DatabaseModule } from './db';
import { AuthModule } from './modules/auth/auth.module';
import { EndpointsModule } from './modules/endpoints/endpoints.module';
import { HealthModule } from './modules/health/health.module';
import { IngestModule } from './modules/ingest/ingest.module';
import { MockRulesModule } from './modules/mock-rules/mock-rules.module';
import { ReplayModule } from './modules/replay/replay.module';
import { RequestsModule } from './modules/requests/requests.module';
import { SseModule } from './modules/sse/sse.module';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    DatabaseModule,
    HealthModule,
    AuthModule,
    EndpointsModule,
    MockRulesModule,
    SseModule,
    RequestsModule,
    IngestModule,
    ReplayModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: DemoAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
