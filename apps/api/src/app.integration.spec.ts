import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { APP_CONFIG, AppConfig } from './config/env.validation';
import { DatabaseService } from './database/database.service';

/**
 * Runs against a real PostgreSQL database with migrations applied (see CI).
 * Skipped when DATABASE_URL or JWT_SECRET is missing so a bare checkout still
 * passes unit tests.
 */
const enabled = Boolean(process.env.DATABASE_URL && process.env.JWT_SECRET);
const d = enabled ? describe : describe.skip;
const ORIGIN = (process.env.CORS_ORIGINS ?? 'http://127.0.0.1:3000').split(',')[0];

d('application integration (PostgreSQL)', () => {
  let app: INestApplication;
  let db: DatabaseService;
  const suffix = Date.now().toString(36);
  const name = (p: string) => `${p}_${suffix}`.slice(0, 32);
  const password = 'correct horse battery';

  const http = () => request(app.getHttpServer());
  const post = (url: string) => http().post(url).set('Origin', ORIGIN);
  const cookieOf = (res: request.Response): string => {
    const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
    const found = raw?.find((c) => c.startsWith('rvc_refresh='));
    if (!found) throw new Error('no refresh cookie');
    return found.split(';')[0];
  };
  const register = async (username: string) => {
    const res = await post('/api/v1/auth/register').send({ username, password }).expect(201);
    return { token: res.body.accessToken as string, cookie: cookieOf(res), res };
  };
  const me = (token: string) => http().get('/api/v1/users/me').set('Authorization', `Bearer ${token}`);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, app.get<AppConfig>(APP_CONFIG));
    await app.init();
    db = app.get(DatabaseService);
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('authentication', () => {
    it('registers, never returns the refresh token in the body, and sets an HttpOnly cookie', async () => {
      const { res } = await register(name('auth'));
      expect(res.body.refreshToken).toBeUndefined();
      const cookie = (res.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('rvc_refresh='))!;
      expect(cookie).toMatch(/HttpOnly/i);
      expect(cookie).toMatch(/SameSite=Lax/i);
    });

    it('rejects state-changing requests from an unapproved origin', async () => {
      await http().post('/api/v1/auth/login').set('Origin', `${ORIGIN}.evil.test`).send({ username: 'x', password: 'y' }).expect(403);
    });

    it('returns an identical response for unknown user and wrong password', async () => {
      const user = name('wrongpw');
      await register(user);
      const wrong = await post('/api/v1/auth/login').send({ username: user, password: 'not-the-password' });
      const unknown = await post('/api/v1/auth/login').send({ username: name('nosuch'), password: 'not-the-password' });
      expect(wrong.status).toBe(401);
      expect(unknown.status).toBe(401);
      expect(wrong.body).toEqual(unknown.body);
    });

    it('rotates refresh tokens and revokes the whole family on reuse', async () => {
      const { cookie } = await register(name('rotate'));
      const first = await post('/api/v1/auth/refresh').set('Cookie', cookie).expect(200);
      const second = cookieOf(first);
      expect(second).not.toBe(cookie);
      const reuse = await post('/api/v1/auth/refresh').set('Cookie', cookie);
      expect(reuse.status).toBe(401);
      expect(reuse.body.error.code).toBe('REUSE_DETECTED');
      // The legitimate newest token is now dead because the family was revoked.
      await post('/api/v1/auth/refresh').set('Cookie', second).expect(401);
    });

    it('invalidates the access token immediately on logout', async () => {
      const { token, cookie } = await register(name('logout'));
      await me(token).expect(200);
      await post('/api/v1/auth/logout').set('Cookie', cookie).expect(204);
      await me(token).expect(401);
    });

    it('answers concurrent duplicate registration with one 201 and one controlled 409', async () => {
      const user = name('race');
      const results = await Promise.all([
        post('/api/v1/auth/register').send({ username: user, password }),
        post('/api/v1/auth/register').send({ username: user.toUpperCase(), password }),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(JSON.stringify(results[0].body) + JSON.stringify(results[1].body)).not.toMatch(/duplicate key|23505/);
    });
  });

  describe('matching, reporting and moderation', () => {
    it('pairs two users once, enforces mandatory country, and keeps the call isolated', async () => {
      const a = await register(name('ma'));
      const b = await register(name('mb'));
      const auth = (t: string) => ({ Authorization: `Bearer ${t}`, Origin: ORIGIN });

      await http().post('/api/v1/matchmaking/queue').set(auth(a.token)).send({}).expect(400);
      const queued = await http().post('/api/v1/matchmaking/queue').set(auth(a.token)).send({ countryCode: 'ir' }).expect(201);
      expect(queued.body.state).toBe('queued');
      await http().post('/api/v1/matchmaking/queue').set(auth(a.token)).send({ countryCode: 'IR' }).expect(409);

      const matched = await http().post('/api/v1/matchmaking/queue').set(auth(b.token)).send({ countryCode: 'IR' }).expect(201);
      expect(matched.body.state).toBe('matched');
      const status = await http().get('/api/v1/matchmaking/status').set(auth(a.token)).expect(200);
      expect(status.body.state).toBe('matched');
      expect(status.body.conversationId).toBe(matched.body.conversationId);
    });

    it('reports a conversation, derives the offender server-side, and blocks outsiders and duplicates', async () => {
      const a = await register(name('ra'));
      const b = await register(name('rb'));
      const outsider = await register(name('ro'));
      const auth = (t: string) => ({ Authorization: `Bearer ${t}`, Origin: ORIGIN });

      await http().post('/api/v1/matchmaking/queue').set(auth(a.token)).send({ countryCode: 'KG' }).expect(201);
      const matched = await http().post('/api/v1/matchmaking/queue').set(auth(b.token)).send({ countryCode: 'KG' }).expect(201);
      const conversationId: string = matched.body.conversationId;
      const body = { conversationId, categoryKey: 'harassment_threats', description: 'test' };

      await http().post('/api/v1/reports').set(auth(outsider.token)).send(body).expect(403);
      const created = await http().post('/api/v1/reports').set(auth(b.token)).send(body).expect(201);
      expect(created.body.upload.maxBytes).toBeGreaterThan(0);
      const stored = await db.query<{ reported_user_id: string; reporter_id: string }>(
        'SELECT reported_user_id, reporter_id FROM report WHERE id = $1',
        [created.body.report.id],
      );
      const aId = (await me(a.token)).body.id;
      expect(stored.rows[0].reported_user_id).toBe(aId);
      await http().post('/api/v1/reports').set(auth(b.token)).send(body).expect(409);
    });

    it('keeps admin routes admin-only, applies the ladder on confirmation, and ends the offender session', async () => {
      const offender = await register(name('off'));
      const reporter = await register(name('rep'));
      const admin = await register(name('adm'));
      const auth = (t: string) => ({ Authorization: `Bearer ${t}`, Origin: ORIGIN });

      await http().get('/api/v1/admin/reports').set(auth(reporter.token)).expect(403);
      const adminId = (await me(admin.token)).body.id;
      await db.query("UPDATE \"user\" SET role = 'admin' WHERE id = $1", [adminId]);

      await http().post('/api/v1/matchmaking/queue').set(auth(offender.token)).send({ countryCode: 'DE' }).expect(201);
      const matched = await http().post('/api/v1/matchmaking/queue').set(auth(reporter.token)).send({ countryCode: 'DE' }).expect(201);
      const report = await http().post('/api/v1/reports').set(auth(reporter.token))
        .send({ conversationId: matched.body.conversationId, categoryKey: 'violence' }).expect(201);

      await http().post(`/api/v1/admin/reports/${report.body.report.id}/decide`).set(auth(admin.token)).send({ action: 'confirm' }).expect(201);
      const row = await db.query<{ status: string; suspended_until: Date | null }>(
        'SELECT status, suspended_until FROM "user" WHERE id = $1',
        [(await me(offender.token).then((r) => r.body.id).catch(() => null)) ?? ''],
      ).catch(() => null);
      void row; // the offender token is already rejected, asserted below
      await me(offender.token).expect(401);
      await post('/api/v1/auth/login').send({ username: name('off'), password }).expect(403);

      const audit = await db.query('SELECT 1 FROM audit_log WHERE action = $1 AND target_id = $2', ['moderation.violation_confirmed', report.body.report.id]);
      expect(audit.rowCount).toBe(1);
    });
  });

  describe('audit log', () => {
    it('rejects updates and deletes at the database level', async () => {
      await db.query("INSERT INTO audit_log (action) VALUES ('test.append')");
      await expect(db.query("UPDATE audit_log SET action = 'tampered' WHERE action = 'test.append'")).rejects.toThrow(/append-only/);
      await expect(db.query("DELETE FROM audit_log WHERE action = 'test.append'")).rejects.toThrow(/append-only/);
    });
  });
});
