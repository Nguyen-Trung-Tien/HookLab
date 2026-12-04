import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { DemoAuthGuard } from './common/guards/demo-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { DatabaseModule } from './db';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [DatabaseModule, HealthModule, AuthModule],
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
