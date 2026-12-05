import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { UsersService } from '../users/users.service';
import { SettingsService } from '../admin/settings.service';
import { AuditService } from '../admin/audit.service';
import { LadderStep, stepFor } from './punishment';

/**
 * Human-controlled moderation. A punishment is applied only when an admin
 * confirms a violation; AI output is advisory.
 */
@Injectable()
export class ModerationService {
  constructor(
    private readonly db: DatabaseService,
    private readonly users: UsersService,
    private readonly settings: SettingsService,
    private readonly audit: AuditService,
  ) {}

  async confirmViolation(adminId: string, reportId: string): Promise<{ sequenceNumber: number; step: LadderStep }> {
    const report = (await this.db.query<{ id: string; reported_user_id: string; state: string }>(
      'SELECT id, reported_user_id, state FROM report WHERE id = $1',
      [reportId],
    )).rows[0];
    if (!report) throw new NotFoundException();
    if (report.state === 'resolved' || report.state === 'rejected') throw new BadRequestException('Report already decided');

    const ladder = await this.settings.get<LadderStep[]>('punishment_ladder');
    return this.db.tx(async (client) => {
      await this.db.query('SELECT id FROM "user" WHERE id = $1 FOR UPDATE', [report.reported_user_id], client);
      const count = (await this.db.query<{ count: string }>(
        'SELECT count(*)::text AS count FROM violation WHERE user_id = $1',
        [report.reported_user_id],
        client,
      )).rows[0];
      const sequenceNumber = Number(count.count) + 1;
      const step = stepFor(sequenceNumber, ladder);
      const suspendedUntil = step.punishment === 'suspension' && step.hours
        ? new Date(Date.now() + step.hours * 3600_000)
        : null;

      await this.db.query(
        `INSERT INTO violation (user_id, report_id, confirmed_by, sequence_number, punishment, suspended_until)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [report.reported_user_id, reportId, adminId, sequenceNumber, step.punishment, suspendedUntil],
        client,
      );
      await this.db.query(
        `UPDATE "user" SET status = $2, suspended_until = $3, session_version = session_version + 1, updated_at = now() WHERE id = $1`,
        [report.reported_user_id, step.punishment === 'ban' ? 'banned' : 'suspended', suspendedUntil],
        client,
      );
      await this.db.query("UPDATE report SET state = 'resolved', resolved_at = now() WHERE id = $1", [reportId], client);
      await this.audit.record(adminId, 'moderation.violation_confirmed', 'report', reportId, { sequenceNumber, step }, client);
      return { sequenceNumber, step };
    });
  }

  async rejectReport(adminId: string, reportId: string, reason: string): Promise<void> {
    const updated = await this.db.query("UPDATE report SET state = 'rejected', resolved_at = now() WHERE id = $1 AND state NOT IN ('resolved','rejected')", [reportId]);
    if (updated.rowCount === 0) throw new BadRequestException('Report already decided');
    await this.audit.record(adminId, 'moderation.report_rejected', 'report', reportId, { reason });
  }

  async appeal(userId: string, violationId: string, text: string): Promise<void> {
    const violation = (await this.db.query<{ user_id: string }>('SELECT user_id FROM violation WHERE id = $1', [violationId])).rows[0];
    if (!violation || violation.user_id !== userId) throw new NotFoundException();
    await this.db.query('INSERT INTO appeal (violation_id, user_id, text) VALUES ($1, $2, $3) ON CONFLICT (violation_id) DO NOTHING', [violationId, userId, text]);
  }

  async decideAppeal(adminId: string, appealId: string, outcome: 'upheld' | 'overturned'): Promise<void> {
    const appeal = (await this.db.query<{ violation_id: string; user_id: string }>('SELECT violation_id, user_id FROM appeal WHERE id = $1 AND state = $2', [appealId, 'open'])).rows[0];
    if (!appeal) throw new NotFoundException();
    await this.db.tx(async (client) => {
      await this.db.query('UPDATE appeal SET state = $2, decided_by = $3, decided_at = now() WHERE id = $1', [appealId, outcome, adminId], client);
      if (outcome === 'overturned') {
        await this.db.query('DELETE FROM violation WHERE id = $1', [appeal.violation_id], client);
        await this.db.query(
          "UPDATE \"user\" SET status = 'active', suspended_until = NULL, updated_at = now() WHERE id = $1",
          [appeal.user_id],
          client,
        );
      }
      await this.audit.record(adminId, 'moderation.appeal_decided', 'appeal', appealId, { outcome }, client);
    });
  }
}
