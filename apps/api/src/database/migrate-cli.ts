import 'dotenv/config';
import { migrate, resolveMigrationsDir } from './migrate';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}

(async () => {
  const dir = await resolveMigrationsDir();
  console.log(`Using migrations in ${dir}`);
  const applied = await migrate(url, dir);
  console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date');
})().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
