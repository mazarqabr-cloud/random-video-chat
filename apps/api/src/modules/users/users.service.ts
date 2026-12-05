import { ConflictException, ForbiddenException, Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import type { PoolClient } from 'pg';
import type { PublicUser, SelfUser, UserRole, UserStatus } from '@rvc/contracts';
import { isSupportedLocale } from '@rvc/contracts';
import { DatabaseService } from '../../database/database.service';

export const USERNAME_PATTERN = /^[A-Za-z0-9_.-]{3,32}$/;

export interface UserRow {
  id: string;
  username: string | null;
  username_normalized: string | null;
  display_name: string | null;
  avatar_key: string | null;
  preferred_language: string | null;
  role: UserRole;
  status: UserStatus;
  session_version: number;
  pending_deletion_at: Date | null;
  deleted_at: Date | null;
  suspended_until: Date | null;
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

@Injectable()
export class UsersService {
  constructor(private readonly db: DatabaseService) {}

  async findById(id: string, client?: PoolClient): Promise<UserRow | null> {
    const { rows } = await this.db.query<UserRow>('SELECT * FROM "user" WHERE id = $1', [id], client);
    return rows[0] ?? null;
  }

  /** Live check used on every authenticated request. Joins the session (token family). */
  async findActiveSession(userId: string, familyId: string): Promise<UserRow | null> {
    await this.liftExpiredSuspension(userId);
    const { rows } = await this.db.query<UserRow>(
      `SELECT u.* FROM "user" u
         JOIN refresh_token_family f ON f.user_id = u.id
        WHERE u.id = $1 AND f.id = $2 AND f.revoked_at IS NULL
          AND u.status = 'active' AND u.deleted_at IS NULL`,
      [userId, familyId],
    );
    return rows[0] ?? null;
  }

  /** A time-limited suspension ends by itself once its end passes. */
  async liftExpiredSuspension(userId: string): Promise<void> {
    await this.db.query(
      `UPDATE "user" SET status = 'active', suspended_until = NULL, updated_at = now()
        WHERE id = $1 AND status = 'suspended' AND suspended_until IS NOT NULL AND suspended_until <= now()`,
      [userId],
    );
  }

  async findByUsername(username: string): Promise<(UserRow & { password_hash: string | null }) | null> {
    const { rows } = await this.db.query<UserRow & { password_hash: string | null }>(
      `SELECT u.*, c.password_hash FROM "user" u
         LEFT JOIN user_credential c ON c.user_id = u.id AND c.type = 'password'
        WHERE u.username_normalized = $1`,
      [normalizeUsername(username)],
    );
    return rows[0] ?? null;
  }

  async createWithPassword(username: string, passwordHash: string, displayName?: string): Promise<UserRow> {
    if (!USERNAME_PATTERN.test(username)) throw new BadRequestException('Invalid username');
    try {
      return await this.db.tx(async (client) => {
        const { rows } = await this.db.query<UserRow>(
          'INSERT INTO "user" (username, username_normalized, display_name) VALUES ($1, $2, $3) RETURNING *',
          [username, normalizeUsername(username), displayName ?? null],
          client,
        );
        await this.db.query(
          "INSERT INTO user_credential (user_id, type, password_hash) VALUES ($1, 'password', $2)",
          [rows[0].id, passwordHash],
          client,
        );
        return rows[0];
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw new ConflictException({ error: { code: 'CONFLICT', message: 'Username already taken' } });
      throw err;
    }
  }

  async findOrCreateGoogle(subject: string): Promise<UserRow> {
    const existing = await this.db.query<UserRow>(
      `SELECT u.* FROM "user" u JOIN oauth_account o ON o.user_id = u.id
        WHERE o.provider = 'google' AND o.provider_subject_id = $1`,
      [subject],
    );
    if (existing.rows[0]) return existing.rows[0];
    try {
      return await this.db.tx(async (client) => {
        const { rows } = await this.db.query<UserRow>('INSERT INTO "user" DEFAULT VALUES RETURNING *', [], client);
        await this.db.query(
          "INSERT INTO oauth_account (user_id, provider, provider_subject_id) VALUES ($1, 'google', $2)",
          [rows[0].id, subject],
          client,
        );
        return rows[0];
      });
    } catch (err) {
      if (isUniqueViolation(err)) {
        const again = await this.db.query<UserRow>(
          `SELECT u.* FROM "user" u JOIN oauth_account o ON o.user_id = u.id
            WHERE o.provider = 'google' AND o.provider_subject_id = $1`,
          [subject],
        );
        if (again.rows[0]) return again.rows[0];
      }
      throw err;
    }
  }

  async toSelf(row: UserRow): Promise<SelfUser> {
    const creds = await this.db.query<{ has_password: boolean; has_google: boolean }>(
      `SELECT EXISTS (SELECT 1 FROM user_credential WHERE user_id = $1) AS has_password,
              EXISTS (SELECT 1 FROM oauth_account WHERE user_id = $1 AND provider = 'google') AS has_google`,
      [row.id],
    );
    return {
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      avatarKey: row.avatar_key,
      role: row.role,
      status: row.status,
      preferredLanguage: row.preferred_language && isSupportedLocale(row.preferred_language) ? row.preferred_language : null,
      hasPassword: creds.rows[0].has_password,
      hasGoogle: creds.rows[0].has_google,
      pendingDeletionAt: row.pending_deletion_at ? row.pending_deletion_at.toISOString() : null,
    };
  }

  toPublic(row: Pick<UserRow, 'id' | 'username' | 'display_name' | 'avatar_key'>): PublicUser {
    return { id: row.id, username: row.username, displayName: row.display_name, avatarKey: row.avatar_key };
  }

  async getPublic(id: string): Promise<PublicUser> {
    const row = await this.findById(id);
    if (!row || row.status === 'deleted') throw new NotFoundException();
    return this.toPublic(row);
  }

  async updateProfile(
    userId: string,
    patch: { username?: string; displayName?: string; preferredLanguage?: string | null; avatarKey?: string | null },
  ): Promise<UserRow> {
    const sets: string[] = [];
    const values: unknown[] = [];
    const push = (column: string, value: unknown) => {
      values.push(value);
      sets.push(`${column} = $${values.length}`);
    };
    if (patch.username !== undefined) {
      if (!USERNAME_PATTERN.test(patch.username)) throw new BadRequestException('Invalid username');
      push('username', patch.username);
      push('username_normalized', normalizeUsername(patch.username));
    }
    if (patch.displayName !== undefined) push('display_name', patch.displayName.slice(0, 64));
    if (patch.preferredLanguage !== undefined) {
      if (patch.preferredLanguage !== null && !isSupportedLocale(patch.preferredLanguage)) {
        throw new BadRequestException('Unsupported language');
      }
      push('preferred_language', patch.preferredLanguage);
    }
    if (patch.avatarKey !== undefined) push('avatar_key', patch.avatarKey);
    if (sets.length === 0) {
      const current = await this.findById(userId);
      if (!current) throw new NotFoundException();
      return current;
    }
    values.push(userId);
    try {
      const { rows } = await this.db.query<UserRow>(
        `UPDATE "user" SET ${sets.join(', ')}, updated_at = now() WHERE id = $${values.length} RETURNING *`,
        values,
      );
      return rows[0];
    } catch (err) {
      if (isUniqueViolation(err)) throw new ConflictException({ error: { code: 'CONFLICT', message: 'Username already taken' } });
      throw err;
    }
  }

  /**
   * Account deletion request. Lock order is global: user, then families, then
   * tokens. All sessions are revoked.
   */
  async requestDeletion(userId: string): Promise<void> {
    await this.db.tx(async (client) => {
      const user = (await this.db.query<UserRow>('SELECT * FROM "user" WHERE id = $1 FOR UPDATE', [userId], client)).rows[0];
      if (!user) throw new NotFoundException();
      if (user.status === 'deleted') throw new ConflictException('Already deleted');
      await this.db.query('SELECT id FROM refresh_token_family WHERE user_id = $1 AND revoked_at IS NULL ORDER BY id FOR UPDATE', [userId], client);
      await this.db.query('SELECT id FROM refresh_token WHERE user_id = $1 AND revoked_at IS NULL ORDER BY id FOR UPDATE', [userId], client);
      await this.db.query('UPDATE refresh_token SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [userId], client);
      await this.db.query('UPDATE refresh_token_family SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [userId], client);
      await this.db.query(
        "UPDATE \"user\" SET status = 'pending_deletion', pending_deletion_at = now(), session_version = session_version + 1, updated_at = now() WHERE id = $1",
        [userId],
        client,
      );
      await this.db.query("INSERT INTO purge_audit (user_id, action, performed_by) VALUES ($1, 'delete', 'self')", [userId], client);
    });
  }

  async cancelDeletion(userId: string): Promise<void> {
    await this.db.tx(async (client) => {
      const user = (await this.db.query<UserRow>('SELECT * FROM "user" WHERE id = $1 FOR UPDATE', [userId], client)).rows[0];
      if (!user || user.status !== 'pending_deletion') throw new ConflictException('No pending deletion');
      await this.db.query(
        "UPDATE \"user\" SET status = 'active', pending_deletion_at = NULL, updated_at = now() WHERE id = $1",
        [userId],
        client,
      );
    });
  }

  /**
   * Final purge after the configurable grace period. The anonymised row is kept
   * as a tombstone because conversations and reports reference it; personal
   * fields and credentials are removed.
   */
  async purgeExpired(graceDays: number): Promise<number> {
    const due = await this.db.query<{ id: string }>(
      `SELECT id FROM "user" WHERE status = 'pending_deletion' AND pending_deletion_at <= now() - ($1 || ' days')::interval`,
      [String(graceDays)],
    );
    let purged = 0;
    for (const { id } of due.rows) {
      await this.db.tx(async (client) => {
        const user = (await this.db.query<UserRow>('SELECT * FROM "user" WHERE id = $1 FOR UPDATE', [id], client)).rows[0];
        if (!user || user.status !== 'pending_deletion') return;
        await this.db.query('DELETE FROM user_credential WHERE user_id = $1', [id], client);
        await this.db.query('DELETE FROM oauth_account WHERE user_id = $1', [id], client);
        await this.db.query('DELETE FROM user_location WHERE user_id = $1', [id], client);
        await this.db.query(
          `UPDATE "user" SET status = 'deleted', username = NULL, username_normalized = NULL, display_name = NULL,
                  avatar_key = NULL, preferred_language = NULL, deleted_at = now(), updated_at = now() WHERE id = $1`,
          [id],
          client,
        );
        await this.db.query(
          "INSERT INTO purge_audit (user_id, action, deleted_at, purged_at, performed_by) VALUES ($1, 'purge', now(), now(), 'system')",
          [id],
          client,
        );
        purged += 1;
      });
    }
    return purged;
  }

  /** Bumping the session version invalidates every outstanding access token. */
  async bumpSessionVersion(userId: string, client?: PoolClient): Promise<void> {
    await this.db.query('UPDATE "user" SET session_version = session_version + 1, updated_at = now() WHERE id = $1', [userId], client);
  }

  assertCanSignIn(user: UserRow): void {
    if (user.status === 'pending_deletion' || user.status === 'deleted' || user.deleted_at) {
      throw new ForbiddenException({ error: { code: 'ACCOUNT_UNAVAILABLE', message: 'Account unavailable' } });
    }
    if (user.status === 'suspended' || user.status === 'banned') {
      throw new ForbiddenException({ error: { code: 'ACCOUNT_DISABLED', message: 'Account disabled' } });
    }
  }
}
