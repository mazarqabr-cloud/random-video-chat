#!/usr/bin/env node
// Append one memory event. Example:
//   node scripts/memory/record.mjs --task APP-001 --type task.completed --agent "Agent X" \
//     --capture summary-only --summary "Added matching" --files a.ts,b.ts \
//     --next "Run CI" --test "npm test::pass" --omission "Tool output summarised"
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { appendEvent } from './lib.mjs';

const args = process.argv.slice(2);
const get = (name, many = false) => {
  const values = [];
  for (let i = 0; i < args.length; i += 1) if (args[i] === `--${name}`) values.push(args[i + 1]);
  return many ? values : values[0];
};

const list = (v) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : undefined);
const tests = get('test', true).map((t) => {
  const [name, outcome = 'unknown', ...rest] = t.split('::');
  return { name, outcome, ...(rest.length ? { detail: rest.join('::') } : {}) };
});

const event = {
  id: get('id') ?? `evt-${Date.now().toString(36)}-${randomUUID().slice(0, 8)}`,
  agent: { name: get('agent') ?? 'unknown-agent', ...(get('session') ? { session_id: get('session') } : {}) },
  task_id: get('task'),
  type: get('type'),
  capture: get('capture') ?? 'summary-only',
  summary: get('summary'),
  files_changed: list(get('files')),
  errors: get('error', true),
  tests,
  next_steps: get('next', true),
  omissions: get('omission', true),
  commit_sha: get('commit'),
};
for (const key of Object.keys(event)) if (event[key] === undefined) delete event[key];
if (event.errors?.length === 0) delete event.errors;

const dir = new URL('../../ai-memory/events/', import.meta.url).pathname;
try {
  const { file, event: written } = await appendEvent(dir, event);
  console.log(`Recorded ${written.id} in ${file.replace(join(dir, '..', '..') + '/', '')}`);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
