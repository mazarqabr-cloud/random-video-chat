import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AuthService } from '../auth/auth.service';
import { MatchingService } from '../matching/matching.service';
import { SettingsService } from '../admin/settings.service';
import { UsersService } from '../users/users.service';

/** Scheduled retention and queue hygiene. All windows come from settings. */
@Injectable()
export class MaintenanceService {
  private readonly logger = new Logger(MaintenanceService.name);

  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
    private readonly matching: MatchingService,
    private readonly settings: SettingsService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async purgeStaleQueue(): Promise<void> {
    const removed = await this.matching.purgeStale().catch((err) => {
      this.logger.error(`Queue purge failed: ${(err as Error).message}`);
      return 0;
    });
    if (removed > 0) this.logger.log(`Removed ${removed} stale queue entries`);
  }

  @Cron(CronExpression.EVERY_HOUR)
  async retention(): Promise<void> {
    try {
      const graceDays = Number(await this.settings.get<number>('deletion_grace_days'));
      const purged = await this.users.purgeExpired(graceDays);
      const cleaned = await this.auth.cleanupExpired(graceDays);
      if (purged || cleaned.tokens || cleaned.families) {
        this.logger.log(`Retention: purged ${purged} accounts, ${cleaned.tokens} tokens, ${cleaned.families} families`);
      }
    } catch (err) {
      this.logger.error(`Retention job failed: ${(err as Error).message}`);
    }
  }
}
