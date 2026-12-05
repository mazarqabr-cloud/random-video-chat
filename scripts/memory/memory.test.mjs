import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appendEvent, deriveTaskStates, readAllEvents, redact, validateEvent } from './lib.mjs';
import { buildBriefing } from './brief.mjs';

const base = (over = {}) => ({
  id: `e-${Math.random().toString(36).slice(2)}`,
  agent: { name: 'Agent A' },
  task_id: 'T-1',
  type: 'task.started',
  capture: 'summary-only',
  summary: 'start',
  ...over,
});

/** A complete event as stored, used for validator unit checks. */
const stored = (over = {}) => ({
  schema_version: '1.0.0',
  timestamp: new Date().toISOString(),
  ...base(over),
});

async function tmpRepo() {
  const root = await mkdtemp(join(tmpdir(), 'mem-'));
  await mkdir(join(root, 'ai-memory', 'events'), { recursive: true });
  for (const f of ['AGENTS.md', 'docs/product/REQUIREMENTS.md', 'ai-memory/current-status.md', 'ai-memory/decisions.md', 'ai-memory/tasks.md']) {
    await mkdir(join(root, f, '..'), { recursive: true });
    await writeFile(join(root, f), 'x');
  }
  return root;
}

test('redacts credentials in text', () => {
  const samples = [
    'token ghp_abcdefghijklmnopqrstuvwxyz0123456789',
    'key sk-abcdefghijklmnopqrstuvwxyz1234',
    'password = hunter2hunter2',
    'Authorization: Bearer abcdefghijklmnop12345',
    'AKIAABCDEFGHIJKLMNOP',
  ];
  for (const s of samples) {
    const { text, count } = redact(s);
    assert.ok(count >= 1, s);
    assert.doesNotMatch(text, /ghp_abc|sk-abcdef|hunter2|abcdefghijklmnop12345|AKIAABCDEFGHIJKLMNOP/);
  }
});

test('appendEvent redacts before writing and records how many redactions occurred', async () => {
  const root = await tmpRepo();
  const dir = join(root, 'ai-memory', 'events');
  const { file } = await appendEvent(dir, base({ summary: 'used ghp_abcdefghijklmnopqrstuvwxyz0123456789 once' }));
  const text = await readFile(file, 'utf8');
  assert.doesNotMatch(text, /ghp_abcdefghijklmnopqrstuvwxyz0123456789/);
  assert.equal(JSON.parse(text).redactions, 1);
});

test('rejects invalid capture levels and unsupported transcript claims', () => {
  assert.ok(validateEvent(stored({ capture: 'transcript' })).some((p) => /invalid capture/.test(p)));
  assert.ok(validateEvent(stored({ capture: 'full' })).some((p) => /omissions/.test(p)));
  assert.ok(validateEvent(stored({ capture: 'partial', omissions: [] })).some((p) => /omissions/.test(p)));
  assert.deepEqual(validateEvent(stored({ capture: 'full', omissions: [] })), []);
  assert.deepEqual(validateEvent(stored({ capture: 'metadata-only' })), []);
});

test('completion events must carry next steps and a tests array', async () => {
  const root = await tmpRepo();
  const dir = join(root, 'ai-memory', 'events');
  await assert.rejects(appendEvent(dir, base({ type: 'task.completed' })), /next_steps/);
  await appendEvent(dir, base({ type: 'task.completed', next_steps: ['x'], tests: [] }));
});

test('is append-only: duplicate ids are refused and existing bytes are never changed', async () => {
  const root = await tmpRepo();
  const dir = join(root, 'ai-memory', 'events');
  const first = base({ id: 'dup-1' });
  const { file } = await appendEvent(dir, first);
  const before = await readFile(file, 'utf8');
  await assert.rejects(appendEvent(dir, first), /already exists/);
  await appendEvent(dir, base({ id: 'other', task_id: 'T-2' }));
  const after = await readFile(file, 'utf8');
  assert.ok(after.startsWith(before));
});

test('different agents write to different files, so concurrent commits cannot conflict', async () => {
  const root = await tmpRepo();
  const dir = join(root, 'ai-memory', 'events');
  await appendEvent(dir, base({ agent: { name: 'Agent A' } }));
  await appendEvent(dir, base({ agent: { name: 'Agent B' } }));
  assert.equal((await readdir(dir)).length, 2);
});

test('Agent B recovers completed, failed and pending work from memory alone, without repeating completed tasks', async () => {
  const root = await tmpRepo();
  const dir = join(root, 'ai-memory', 'events');

  // Agent A completes REC-1, then fails APP-1 and records the ruled-out approach.
  const A = { name: 'Agent A' };
  await appendEvent(dir, base({ agent: A, task_id: 'REC-1', type: 'task.started' }), new Date('2026-12-05T01:00:00Z'));
  await appendEvent(dir, base({ agent: A, task_id: 'REC-1', type: 'task.completed', summary: 'Recovered requirements', next_steps: ['Build API'], tests: [], commit_sha: 'abc123' }), new Date('2026-12-05T01:05:00Z'));
  await appendEvent(dir, base({ agent: A, task_id: 'APP-1', type: 'task.started' }), new Date('2026-12-05T01:10:00Z'));
  await appendEvent(dir, base({ agent: A, task_id: 'APP-1', type: 'task.failed', summary: 'Native bcrypt build failed', errors: ['bcrypt native build failed on CI'], next_steps: ['Use argon2 instead; do not retry bcrypt'] }), new Date('2026-12-05T01:20:00Z'));

  // Agent B has no access to A's conversation, only the repository files.
  const briefing = await buildBriefing(root);
  assert.deepEqual(briefing.completed, ['REC-1']);
  assert.deepEqual(briefing.open, ['APP-1']);
  assert.match(briefing.markdown, /REC-1: Recovered requirements \(commit abc123\)/);
  assert.match(briefing.markdown, /bcrypt native build failed/);
  assert.match(briefing.markdown, /do not retry bcrypt/);
  assert.match(briefing.markdown, /summary-only/);

  // Agent B continues the open task; REC-1 is never offered again.
  await appendEvent(dir, base({ agent: { name: 'Agent B' }, task_id: 'APP-1', type: 'task.completed', summary: 'Implemented with argon2', next_steps: ['Run CI'], tests: [{ name: 'unit', outcome: 'pass' }] }), new Date('2026-12-05T02:00:00Z'));
  const after = await buildBriefing(root);
  assert.deepEqual(after.completed.sort(), ['APP-1', 'REC-1']);
  assert.deepEqual(after.open, []);
  const states = deriveTaskStates(await readAllEvents(dir));
  assert.equal(states.get('REC-1').events.filter((e) => e.type === 'task.started').length, 1);
});
