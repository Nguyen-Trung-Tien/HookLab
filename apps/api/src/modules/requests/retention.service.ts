import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { RequestsRepository } from './requests.repository';

const RETENTION_BATCH_SIZE = 1000;
const MAX_BATCHES_PER_RUN = 500;

@Injectable()
export class RetentionService {
  private readonly logger = new Logger(RetentionService.name);
  private isRunning = false;

  constructor(private readonly requestsRepo: RequestsRepository) {}

  @Cron('0 2 * * *', { timeZone: 'UTC' })
  async cleanupExpiredRequests(): Promise<number> {
    if (this.isRunning) {
      this.logger.warn('Skipping retention cleanup: previous run is still in progress.');
      return 0;
    }

    this.isRunning = true;
    let totalDeleted = 0;

    try {
      for (let batch = 0; batch < MAX_BATCHES_PER_RUN; batch += 1) {
        const deleted = await this.requestsRepo.deleteExpiredBatch(RETENTION_BATCH_SIZE);
        totalDeleted += deleted;

        if (deleted < RETENTION_BATCH_SIZE) {
          break;
        }
      }

      if (totalDeleted > 0) {
        this.logger.log(`Retention cleanup removed ${totalDeleted} expired captured_requests.`);
      }

      return totalDeleted;
    } finally {
      this.isRunning = false;
    }
  }
}
