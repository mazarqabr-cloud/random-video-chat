// Shared helpers for the development-only agent memory tooling.
// No dependencies; Node 20+. Never imported by application code.
import { appendFile, mkdir, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

export const CAPTURE_LEVELS = ['full', 'partial', 'summary-only', 'metadata-only'];
export const EVENT_TYPES = [
  'task.started', 'tool.activity', 'task.completed', 'task.failed',
  'decision.recorded', 'verification.recorded', 'handoff.recovered',
];
export const REQUIRED = ['schema_version', 'id', 'timestamp', 'agent', 'task_id', 'type', 'capture', 'summary'];

// Order matters. Specific credential shapes must be redacted before the generic
// `key: value` rule, otherwise that rule consumes only the scheme word (for
// example "Bearer" in "Authorization: Bearer <token>") and leaves the actual
// secret in the text.
const SECRET_PATTERNS = [
  [/gh[pousr]_[A-Za-z0-9]{20,}/g, '[REDACTED:github-token]'],
  [/github_pat_[A-Za-z0-9_]{20,}/g, '[REDACTED:github-token]'],
  [/sk-[A-Za-z0-9_-]{20,}/g, '[REDACTED:api-key]'],
  [/AKIA[0-9A-Z]{16}/g, '[REDACTED:aws-key]'],
  [/AIza[0-9A-Za-z_-]{30,}/g, '[REDACTED:google-key]'],
  [/xox[baprs]-[A-Za-z0-9-]{10,}/g, '[REDACTED:slack-token]'],
  [/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, '[REDACTED:jwt]'],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[REDACTED:private-key]'],
  [/(\bbearer\s+)[A-Za-z0-9._~+/=-]{12,}/gi, '$1[REDACTED]'],
  [/(\b(?:password|passwd|secret|token|api[_-]?key|authorization)\b\s*[:=]\s*)("[^"]+"|'[^']+'|[^\s,;]+)/gi, '$1[REDACTED]'],
];

/** Redacts credentials from any string. Returns the clean text and a redaction count. */
export function redact(text) {
  let count = 0;
  let out = String(text);
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, (...args) => {
      count += 1;
      return replacement.includes('$1') ? replacement.replace('$1', args[1]) : replacement;
    });
  }
  return { text: out, count };
}

export function redactDeep(value, tally = { count: 0 }) {
  if (typeof value === 'string') {
    const { text, count } = redact(value);
    tally.count += count;
    return text;
  }
  if (Array.isArray(value)) return value.map((item) => redactDeep(item, tally));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, redactDeep(v, tally)]));
  }
  return value;
}

export function validateEvent(event) {
  const problems = [];
  for (const key of REQUIRED) if (!(key in event)) problems.push(`missing ${key}`);
  if (event.schema_version !== '1.0.0') problems.push('unsupported schema_version');
  if (event.capture && !CAPTURE_LEVELS.includes(event.capture)) problems.push(`invalid capture: ${event.capture}`);
  if (event.type && !EVENT_TYPES.includes(event.type)) problems.push(`invalid type: ${event.type}`);
  if (event.timestamp && Number.isNaN(Date.parse(event.timestamp))) problems.push('invalid timestamp');
  if (event.agent && typeof event.agent.name !== 'string') problems.push('agent.name must be a string');
  // A claim of full capture must say what was captured and what was omitted.
  if (event.capture === 'full' && !Array.isArray(event.omissions)) problems.push('capture=full requires an omissions array (may be empty)');
  if (event.capture === 'partial' && (!Array.isArray(event.omissions) || event.omissions.length === 0)) {
    problems.push('capture=partial requires a non-empty omissions array');
  }
  if (event.type === 'task.completed') {
    if (!Array.isArray(event.next_steps)) problems.push('task.completed requires next_steps');
    if (!Array.isArray(event.tests)) problems.push('task.completed requires tests (may be empty)');
  }
  return problems;
}

export async function readAllEvents(eventsDir) {
  const files = (await readdir(eventsDir)).filter((n) => n.endsWith('.jsonl')).sort();
  const events = [];
  for (const file of files) {
    const text = await readFile(join(eventsDir, file), 'utf8');
    for (const [index, raw] of text.split('\n').entries()) {
      if (!raw.trim()) continue;
      let parsed;
      try { parsed = JSON.parse(raw); } catch { throw new Error(`${file}:${index + 1}: invalid JSON`); }
      events.push({ ...parsed, __file: file, __line: index + 1 });
    }
  }
  return events.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
}

/**
 * Appends one event. Every writer gets its own file per agent per day so two
 * agents committing concurrently never touch the same bytes and cannot create
 * merge conflicts or overwrite history.
 */
export async function appendEvent(eventsDir, event, now = new Date()) {
  const tally = { count: 0 };
  const clean = redactDeep(event, tally);
  const full = {
    schema_version: '1.0.0',
    timestamp: now.toISOString(),
    ...clean,
  };
  if (tally.count > 0) full.redactions = (full.redactions ?? 0) + tally.count;
  const problems = validateEvent(full);
  if (problems.length) throw new Error(`Invalid event: ${problems.join('; ')}`);
  const existing = await readAllEvents(eventsDir).catch(() => []);
  if (existing.some((e) => e.id === full.id)) throw new Error(`Event id already exists: ${full.id}`);
  await mkdir(eventsDir, { recursive: true });
  const agent = String(full.agent.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'agent';
  const file = join(eventsDir, `${now.toISOString().slice(0, 10)}-${agent}.jsonl`);
  await appendFile(file, `${JSON.stringify(full)}\n`, { flag: 'a' });
  return { file, event: full };
}

/**
 * Derives task state purely from the append-only event log. A task is complete
 * when it has a task.completed event and no later task.started/task.failed.
 */
export function deriveTaskStates(events) {
  const tasks = new Map();
  for (const e of events) {
    const t = tasks.get(e.task_id) ?? { id: e.task_id, state: 'unknown', events: [], files: new Set(), failures: [], next: [], tests: [] };
    t.events.push(e);
    for (const f of e.files_changed ?? []) t.files.add(f);
    if (e.type === 'task.started') t.state = 'in_progress';
    if (e.type === 'task.completed') { t.state = 'completed'; t.summary = e.summary; t.next = e.next_steps ?? []; t.tests = e.tests ?? []; t.commit = e.commit_sha ?? t.commit; }
    if (e.type === 'task.failed') { t.state = 'failed'; t.failures.push(...(e.errors ?? [e.summary])); t.next = e.next_steps ?? t.next; }
    tasks.set(e.task_id, t);
  }
  return tasks;
}

export function captureProfile(events) {
  const counts = Object.fromEntries(CAPTURE_LEVELS.map((l) => [l, 0]));
  for (const e of events) if (e.capture in counts) counts[e.capture] += 1;
  return counts;
}
