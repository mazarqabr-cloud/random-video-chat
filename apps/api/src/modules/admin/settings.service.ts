import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { AuditService } from './audit.service';

@Injectable()
export class SettingsService {
  constructor(private readonly db: DatabaseService, private readonly audit: AuditService) {}

  async get<T>(key: string): Promise<T> {
    const { rows } = await this.db.query<{ value: T }>('SELECT value FROM app_setting WHERE key = $1', [key]);
    if (!rows[0]) throw new NotFoundException(`Unknown setting ${key}`);
    return rows[0].value;
  }

  async all(): Promise<Record<string, unknown>> {
    const { rows } = await this.db.query<{ key: string; value: unknown }>('SELECT key, value FROM app_setting ORDER BY key');
    return Object.fromEntries(rows.map((r) => [r.key, r.value]));
  }

  async set(adminId: string, key: string, value: unknown): Promise<void> {
    const updated = await this.db.query(
      'UPDATE app_setting SET value = $2, updated_by = $3, updated_at = now() WHERE key = $1',
      [key, JSON.stringify(value), adminId],
    );
    if (updated.rowCount === 0) throw new NotFoundException(`Unknown setting ${key}`);
    await this.audit.record(adminId, 'settings.updated', 'setting', key, { value });
  }
}
