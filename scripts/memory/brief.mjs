#!/usr/bin/env node
// Generates the briefing an incoming agent reads first. It derives state only
// from the append-only event log plus the human-written status files, so it
// works without any access to a previous agent's conversation.
import { readFile } from 'node:fs/promises';
import { execSync } from 'node:child_process';
import { join } from 'node:path';
import { captureProfile, deriveTaskStates, readAllEvents } from './lib.mjs';
import { parseAppHead, staleApplicationHead, tasksMissingCompletionEvents, crossReferenceStatus } from './state.mjs';

/** Reads the latest commit that touched application code, or null outside a git checkout. */
function latestApplicationCommit(root) {
  try {
    return execSync('git log -1 --format=%H -- apps packages', { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || null;
  } catch {
    return null;
  }
}

export async function buildBriefing(root, { appHead } = {}) {
  const events = await readAllEvents(join(root, 'ai-memory', 'events'));
  const tasks = deriveTaskStates(events);
  const completed = [...tasks.values()].filter((t) => t.state === 'completed');
  const open = [...tasks.values()].filter((t) => t.state === 'in_progress' || t.state === 'failed');
  const lines = [];
  lines.push('# Agent briefing (generated from ai-memory/events)');
  lines.push('');
  lines.push('## Already completed - do not repeat');
  if (completed.length === 0) lines.push('- none recorded');
  for (const t of completed) lines.push(`- ${t.id}: ${t.summary}${t.commit ? ` (commit ${t.commit})` : ''}`);
  lines.push('');
  lines.push('## Open or failed work');
  if (open.length === 0) lines.push('- none recorded');
  for (const t of open) {
    lines.push(`- ${t.id} [${t.state}]`);
    for (const f of t.failures) lines.push(`  - failure: ${f}`);
    for (const n of t.next) lines.push(`  - next: ${n}`);
  }
  lines.push('');
  lines.push('## Continuation instructions from latest completed tasks');
  for (const t of completed.slice(-3)) for (const n of t.next) lines.push(`- (${t.id}) ${n}`);
  lines.push('');
  lines.push('## Capture quality');
  lines.push(`Event counts by capture level: ${JSON.stringify(captureProfile(events))}.`);
  lines.push('Only events marked full carry verbatim content. Others are partial, summaries, or metadata and must not be treated as transcripts.');
  lines.push('');

  // Stale-state warnings. A briefing that silently repeats a stale status file
  // is worse than no briefing, so these are printed with the briefing itself.
  const warnings = [];
  const statusMd = await readFile(join(root, 'ai-memory', 'current-status.md'), 'utf8').catch(() => '');
  const tasksMd = await readFile(join(root, 'ai-memory', 'tasks.md'), 'utf8').catch(() => '');
  if (statusMd) {
    const actual = appHead ?? latestApplicationCommit(root);
    warnings.push(...staleApplicationHead({ recorded: parseAppHead(statusMd), actual }));
  }
  if (tasksMd) {
    for (const id of tasksMissingCompletionEvents(tasksMd, events)) {
      warnings.push(`${id} is marked complete in tasks.md but has no task.completed event`);
    }
    if (statusMd) warnings.push(...crossReferenceStatus(tasksMd, statusMd));
  }
  lines.push('## Stale-state warnings');
  if (warnings.length === 0) lines.push('- none: projections agree with the event log');
  for (const w of warnings) lines.push(`- WARNING: ${w}`);
  lines.push('');

  lines.push('## Required reading before editing');
  for (const f of ['AGENTS.md', 'docs/product/REQUIREMENTS.md', 'ai-memory/current-status.md', 'ai-memory/decisions.md', 'ai-memory/tasks.md']) {
    const text = await readFile(join(root, f), 'utf8').then(() => 'present', () => 'MISSING');
    lines.push(`- ${f}: ${text}`);
  }
  return { markdown: lines.join('\n'), completed: completed.map((t) => t.id), open: open.map((t) => t.id), warnings, tasks };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = new URL('../../', import.meta.url).pathname;
  console.log((await buildBriefing(root)).markdown);
}
