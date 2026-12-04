import { Controller, Get, Inject } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { Public } from '../../common/decorators/public.decorator';
import { DRIZZLE_DB, type DrizzleDb } from '../../db';

@Controller('health')
export class HealthController {
  constructor(@Inject(DRIZZLE_DB) private readonly db: DrizzleDb) {}

  @Public()
  @Get()
  async check(): Promise<{
    status: 'ok';
    database: 'connected';
    timestamp: string;
  }> {
    await this.db.execute(sql`SELECT 1`);
    return {
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    };
  }
}
