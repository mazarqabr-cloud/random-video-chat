// Fails if application code or its build/deploy config references the AI memory
// system. This is the automated guarantee that the development-only memory
// system never becomes part of the application runtime, UI or business logic.
import { readdir, readFile, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';

const root = new URL('../../', import.meta.url).pathname;
// Directories that MUST exist and MUST be clean. A missing directory is a
// failure, not a pass: silently scanning nothing used to look like success.
const required = ['apps', 'packages'];
// Scanned when present. Deployment and container config must not mount or copy
// the memory system into a running application image.
const optional = ['infra', 'deploy', '.docker', 'docker'];
const skipDirs = new Set(['node_modules', 'dist', '.next', 'build', 'coverage', '.turbo']);
const scanExt = /\.(ts|tsx|js|jsx|mjs|cjs|json|css|md|ya?ml|env|sh|dockerfile)$/i;
const scanName = /^(dockerfile|docker-compose\.ya?ml|procfile)$/i;
const forbidden = [/ai-memory/, /scripts\/memory/];
const violations = [];
let filesScanned = 0;

async function walk(dir) {
  for (const name of await readdir(dir)) {
    if (skipDirs.has(name)) continue;
    const path = join(dir, name);
    const info = await stat(path);
    if (info.isDirectory()) {
      await walk(path);
      continue;
    }
    if (!scanExt.test(name) && !scanName.test(name)) continue;
    filesScanned += 1;
    const text = await readFile(path, 'utf8');
    for (const pattern of forbidden) {
      if (pattern.test(text)) violations.push(`${relative(root, path)} references ${pattern}`);
    }
  }
}

for (const dir of required) {
  try {
    const info = await stat(join(root, dir));
    if (!info.isDirectory()) throw new Error('not a directory');
    await walk(join(root, dir));
  } catch {
    violations.push(`required application directory "${dir}" is missing or unreadable; the separation check cannot vouch for code it never read`);
  }
}

for (const dir of optional) {
  await walk(join(root, dir)).catch(() => undefined);
}

// Root-level container and deployment files.
for (const name of await readdir(root)) {
  if (!scanName.test(name) && !/^(dockerfile|\.dockerignore)/i.test(name)) continue;
  const path = join(root, name);
  if (!(await stat(path)).isFile()) continue;
  filesScanned += 1;
  const text = await readFile(path, 'utf8');
  for (const pattern of forbidden) {
    if (pattern.test(text)) violations.push(`${name} references ${pattern}`);
  }
}

const rootPkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
for (const ws of rootPkg.workspaces ?? []) {
  if (ws.includes('memory')) violations.push(`workspace ${ws} includes memory tooling`);
}
// Application dependencies must never pull in the memory tooling.
for (const field of ['dependencies', 'devDependencies']) {
  for (const dep of Object.keys(rootPkg[field] ?? {})) {
    if (/ai-?memory/i.test(dep)) violations.push(`root ${field} includes ${dep}`);
  }
}

if (filesScanned === 0) {
  violations.push('no application files were scanned; the check is not meaningful');
}

if (violations.length) {
  console.error(`Separation violations (${filesScanned} files scanned):\n` + violations.join('\n'));
  process.exit(1);
}
console.log(`Application packages do not reference the memory system (${filesScanned} files scanned).`);
