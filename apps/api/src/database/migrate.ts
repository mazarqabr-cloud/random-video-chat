import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool } from 'pg';

const LOCK_KEY = 7301001;

/** Works whether migrations sit beside compiled output or only in src. */
export async function resolveMigrationsDir(): Promise<string> {
  const candidates = [
    join(__dirname, 'migrations'),
    join(__dirname, '..', '..', 'src', 'database', 'migrations'),
    join(process.cwd(), 'src', 'database', 'migrations'),
    join(process.cwd(), 'apps', 'api', 'src', 'database', 'migrations'),
  ];
  for (const dir of candidates) {
    const ok = await stat(dir).then((s) => s.isDirectory()).catch(() => false);
    if (ok) {
      const files = (await readdir(dir)).filter((f) => f.endsWith('.sql'));
      if (files.length > 0) return dir;
    }
  }
  throw new Error(`No migrations found. Looked in:\n${candidates.join('\n')}`);
}

/**
 * Applies SQL migrations in filename order under an advisory lock so concurrent
 * starts cannot race. Runs independently of application startup.
 */
export async function migrate(databaseUrl: string, dir?: string): Promise<string[]> {
  const migrationsDir = dir ?? (await resolveMigrationsDir());
  const pool = new Pool({ connectionString: databaseUrl, max: 1 });
  const client = await pool.connect();
  const applied: string[] = [];
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
    await client.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    );
    const done = new Set(
      (await client.query<{ name: string }>('SELECT name FROM schema_migrations')).rows.map((r) => r.name),
    );
    const files = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
    for (const file of files) {
      if (done.has(file)) continue;
      const sql = await readFile(join(migrationsDir, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
        applied.push(file);
      } catch (err) {
        await client.query('ROLLBACK');
        throw new Error(`Migration ${file} failed: ${(err as Error).message}`);
      }
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => undefined);
    client.release();
    await pool.end();
  }
  return applied;
}
