import { Inject, Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import type { AuthTokens } from '@rvc/contracts';
import { APP_CONFIG, AppConfig } from '../../config/env.validation';
import { DatabaseService } from '../../database/database.service';
import { PasswordService } from '../../common/password.service';
import { UserRow, UsersService } from '../users/users.service';

export interface SessionResult {
  tokens: AuthTokens;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: UserRow;
}

export const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');
const newToken = (): string => randomBytes(32).toString('base64url');

function unauthorized(code: string, message: string): UnauthorizedException {
  return new UnauthorizedException({ error: { code: 'UNAUTHORIZED', message, details: { reason: code } } });
}

type RotationOutcome =
  | { kind: 'ok'; user: UserRow; refreshToken: string; refreshExpiresAt: Date; familyId: string }
  | { kind: 'reuse' }
  | { kind: 'fail'; status: 401 | 403; reason: string };

@Injectable()
export class AuthService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly db: DatabaseService,
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
  ) {}

  async register(username: string, password: string): Promise<SessionResult> {
    const hash = await this.passwords.hash(password);
    const user = await this.users.createWithPassword(username, hash);
    return this.issueSession(user);
  }

  async login(username: string, password: string): Promise<SessionResult> {
    let user = await this.users.findByUsername(username);
    if (!user || !user.password_hash) {
      await this.passwords.burnTime(password); // same work whether or not the user exists
      throw unauthorized('invalid_credentials', 'Invalid credentials');
    }
    const ok = await this.passwords.verify(user.password_hash, password);
    if (!ok) throw unauthorized('invalid_credentials', 'Invalid credentials');
    await this.users.liftExpiredSuspension(user.id);
    const fresh = await this.users.findById(user.id);
    user = { ...fresh!, password_hash: user.password_hash };
    this.users.assertCanSignIn(user);
    return this.issueSession(user);
  }

  async issueSession(user: UserRow): Promise<SessionResult> {
    const refreshToken = newToken();
    const refreshExpiresAt = new Date(Date.now() + this.config.refreshTokenTtlDays * 86_400_000);
    const familyId = await this.db.tx(async (client) => {
      const family = await this.db.query<{ id: string }>(
        'INSERT INTO refresh_token_family (user_id) VALUES ($1) RETURNING id',
        [user.id],
        client,
      );
      await this.db.query(
        'INSERT INTO refresh_token (family_id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)',
        [family.rows[0].id, user.id, sha256(refreshToken), refreshExpiresAt],
        client,
      );
      return family.rows[0].id;
    });
    return { tokens: await this.signAccess(user, familyId), refreshToken, refreshExpiresAt, user };
  }

  private async signAccess(user: UserRow, familyId: string): Promise<AuthTokens> {
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, fid: familyId, sv: user.session_version },
      { expiresIn: this.config.accessTokenTtlSeconds },
    );
    return { accessToken, expiresInSeconds: this.config.accessTokenTtlSeconds };
  }

  /**
   * Rotation. Global lock order: user, then family, then token. Reuse of a
   * revoked token revokes the whole family and commits that revocation.
   */
  async refresh(rawToken: string | undefined): Promise<SessionResult> {
    if (!rawToken) throw unauthorized('missing_token', 'Missing refresh token');
    const hash = sha256(rawToken);
    const probe = await this.db.query<{ user_id: string; family_id: string }>(
      'SELECT user_id, family_id FROM refresh_token WHERE token_hash = $1',
      [hash],
    );
    if (!probe.rows[0]) throw unauthorized('unknown_token', 'Invalid refresh token');
    const { user_id: userId, family_id: familyId } = probe.rows[0];
    await this.users.liftExpiredSuspension(userId);

    const next = newToken();
    const nextExpires = new Date(Date.now() + this.config.refreshTokenTtlDays * 86_400_000);

    const outcome = await this.db.tx<RotationOutcome>(async (client) => {
      const user = (await this.db.query<UserRow>('SELECT * FROM "user" WHERE id = $1 FOR UPDATE', [userId], client)).rows[0];
      const family = (await this.db.query<{ id: string; revoked_at: Date | null }>(
        'SELECT id, revoked_at FROM refresh_token_family WHERE id = $1 FOR UPDATE', [familyId], client)).rows[0];
      const token = (await this.db.query<{ id: string; revoked_at: Date | null; expires_at: Date; family_id: string; user_id: string }>(
        'SELECT id, revoked_at, expires_at, family_id, user_id FROM refresh_token WHERE token_hash = $1 FOR UPDATE', [hash], client)).rows[0];

      if (!user || !family || !token || token.family_id !== family.id || token.user_id !== user.id) {
        return { kind: 'fail', status: 401, reason: 'unknown_token' };
      }
      if (family.revoked_at) return { kind: 'fail', status: 401, reason: 'family_revoked' };
      if (token.revoked_at) {
        await this.db.query('UPDATE refresh_token_family SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL', [family.id], client);
        return { kind: 'reuse' };
      }
      if (token.expires_at.getTime() <= Date.now()) return { kind: 'fail', status: 401, reason: 'token_expired' };
      if (user.status === 'pending_deletion' || user.status === 'deleted' || user.deleted_at) {
        return { kind: 'fail', status: 403, reason: 'account_unavailable' };
      }
      if (user.status !== 'active') return { kind: 'fail', status: 403, reason: 'account_disabled' };

      const inserted = await this.db.query<{ id: string }>(
        'INSERT INTO refresh_token (family_id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, $4) RETURNING id',
        [family.id, user.id, sha256(next), nextExpires],
        client,
      );
      const updated = await this.db.query(
        'UPDATE refresh_token SET revoked_at = now(), replaced_by_token_id = $2 WHERE id = $1 AND revoked_at IS NULL',
        [token.id, inserted.rows[0].id],
        client,
      );
      if (updated.rowCount !== 1) throw new Error('concurrent_modification');
      await this.db.query('UPDATE refresh_token_family SET last_used_at = now() WHERE id = $1', [family.id], client);
      return { kind: 'ok', user, refreshToken: next, refreshExpiresAt: nextExpires, familyId: family.id };
    });

    if (outcome.kind === 'reuse') {
      throw new UnauthorizedException({ error: { code: 'REUSE_DETECTED', message: 'Refresh token reuse detected' } });
    }
    if (outcome.kind === 'fail') {
      if (outcome.status === 403) {
        throw new ForbiddenException({
          error: { code: outcome.reason === 'account_unavailable' ? 'ACCOUNT_UNAVAILABLE' : 'ACCOUNT_DISABLED', message: 'Account not available' },
        });
      }
      throw unauthorized(outcome.reason, 'Invalid refresh token');
    }
    return {
      tokens: await this.signAccess(outcome.user, outcome.familyId),
      refreshToken: outcome.refreshToken,
      refreshExpiresAt: outcome.refreshExpiresAt,
      user: outcome.user,
    };
  }

  /** Logout uses the same lock order as rotation (legacy audit SEC-02). */
  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken) return;
    const probe = await this.db.query<{ user_id: string; family_id: string }>(
      'SELECT user_id, family_id FROM refresh_token WHERE token_hash = $1',
      [sha256(rawToken)],
    );
    if (!probe.rows[0]) return;
    const { user_id: userId, family_id: familyId } = probe.rows[0];
    await this.db.tx(async (client) => {
      await this.db.query('SELECT id FROM "user" WHERE id = $1 FOR UPDATE', [userId], client);
      await this.db.query('SELECT id FROM refresh_token_family WHERE id = $1 FOR UPDATE', [familyId], client);
      await this.db.query('SELECT id FROM refresh_token WHERE family_id = $1 AND revoked_at IS NULL ORDER BY id FOR UPDATE', [familyId], client);
      await this.db.query('UPDATE refresh_token SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL', [familyId], client);
      await this.db.query('UPDATE refresh_token_family SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL', [familyId], client);
    });
  }

  /** Cleanup is ordered: tokens first, then families with no tokens left. */
  async cleanupExpired(retentionDays: number): Promise<{ tokens: number; families: number }> {
    const interval = `${Math.max(1, Math.floor(retentionDays))} days`;
    const tokens = await this.db.query(
      `DELETE FROM refresh_token WHERE (expires_at <= now() - $1::interval) OR (revoked_at IS NOT NULL AND revoked_at <= now() - $1::interval)`,
      [interval],
    );
    const families = await this.db.query(
      `DELETE FROM refresh_token_family f WHERE f.last_used_at <= now() - $1::interval
         AND NOT EXISTS (SELECT 1 FROM refresh_token t WHERE t.family_id = f.id)`,
      [interval],
    );
    return { tokens: tokens.rowCount ?? 0, families: families.rowCount ?? 0 };
  }
}
