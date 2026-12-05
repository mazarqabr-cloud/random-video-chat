// Fails if application code or its build config references the AI memory system.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';

const root = new URL('../../', import.meta.url).pathname;
const scanned = ['apps', 'packages'];
const skipDirs = new Set(['node_modules', 'dist', '.next', 'build', 'coverage']);
const forbidden = [/ai-memory/, /scripts\/memory/];
const violations = [];

async function walk(dir) {
  for (const name of await readdir(dir)) {
    if (skipDirs.has(name)) continue;
    const path = join(dir, name);
    const info = await stat(path);
    if (info.isDirectory()) await walk(path);
    else if (/\.(ts|tsx|js|mjs|cjs|json|css|md)$/.test(name)) {
      const text = await readFile(path, 'utf8');
      for (const pattern of forbidden) if (pattern.test(text)) violations.push(`${relative(root, path)} references ${pattern}`);
    }
  }
}

for (const dir of scanned) await walk(join(root, dir)).catch(() => undefined);

const rootPkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
for (const ws of rootPkg.workspaces) {
  if (ws.includes('memory')) violations.push(`workspace ${ws} includes memory tooling`);
}

if (violations.length) {
  console.error('Separation violations:\n' + violations.join('\n'));
  process.exit(1);
}
console.log('Application packages do not reference the memory system.');
