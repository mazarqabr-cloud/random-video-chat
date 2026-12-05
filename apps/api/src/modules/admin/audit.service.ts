import { Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { DatabaseService } from '../../database/database.service';

/** Append-only admin audit log; the database rejects updates and deletes. */
@Injectable()
export class AuditService {
  constructor(private readonly db: DatabaseService) {}

  async record(
    actorId: string | null,
    action: string,
    targetType: string | null,
    targetId: string | null,
    detail: Record<string, unknown> = {},
    client?: PoolClient,
  ): Promise<void> {
    await this.db.query(
      'INSERT INTO audit_log (actor_id, action, target_type, target_id, detail) VALUES ($1, $2, $3, $4, $5)',
      [actorId, action, targetType, targetId, JSON.stringify(detail)],
      client,
    );
  }

  async list(limit = 100): Promise<unknown[]> {
    const { rows } = await this.db.query('SELECT * FROM audit_log ORDER BY id DESC LIMIT $1', [Math.min(limit, 500)]);
    return rows;
  }
}
