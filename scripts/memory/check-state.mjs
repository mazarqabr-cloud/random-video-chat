#!/usr/bin/env node
// Fails CI when the memory projections disagree with the append-only event log
// or with each other. Complements validate.mjs (per-event schema) and
// check-separation.mjs (no memory references in application code).
import { readFile } from 'node:fs/promises';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { readAllEvents } from './lib.mjs';
import {
  tasksMissingCompletionEvents,
  crossReferenceStatus,
  structuralProblems,
  tasksMissingFromStatus,
  unevidencedCiRefs,
  parseAppHead,
  staleApplicationHead,
} from './state.mjs';

const root = new URL('../../', import.meta.url).pathname;
const events = await readAllEvents(join(root, 'ai-memory', 'events'));
const tasksMd = await readFile(join(root, 'ai-memory', 'tasks.md'), 'utf8');
const statusMd = await readFile(join(root, 'ai-memory', 'current-status.md'), 'utf8');

const problems = [];
for (const p of structuralProblems(tasksMd, statusMd)) problems.push(p);
for (const id of tasksMissingCompletionEvents(tasksMd, events)) {
  problems.push(`tasks.md marks ${id} complete but no task.completed event exists for it`);
}
for (const p of crossReferenceStatus(tasksMd, statusMd)) problems.push(p);
for (const p of tasksMissingFromStatus(tasksMd, statusMd)) problems.push(p);
for (const p of unevidencedCiRefs(statusMd, events)) problems.push(p);

try {
  const recorded = parseAppHead(statusMd);
  const actual = execSync('git log -1 --format=%H -- apps packages', {
    cwd: root,
    stdio: ['ignore', 'pipe', 'ignore'],
  }).toString().trim();
  for (const p of staleApplicationHead({ recorded, actual })) problems.push(p);
} catch {
  console.log('note: git application-HEAD comparison skipped (history unavailable).');
}

if (problems.length) {
  console.error(`State consistency problems (${events.length} events checked):\n` + problems.map((p) => ' - ' + p).join('\n'));
  process.exit(1);
}
console.log(`State consistent: ${events.length} events; structure, completion, handoff and CI cross-checks passed.`);
