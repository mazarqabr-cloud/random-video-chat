import test from 'node:test';
import assert from 'node:assert/strict';
import { validateEvent } from './lib.mjs';
import {
  parseTaskTable,
  completedTaskIds,
  tasksMissingCompletionEvents,
  parseStatusLists,
  crossReferenceStatus,
  unevidencedCiRefs,
  parseAppHead,
  staleApplicationHead,
} from './state.mjs';

const TASKS = [
  '| ID | State | Summary | Evidence |',
  '|---|---|---|---|',
  '| BOOT-001 | complete | boot | commit a9c3de3 |',
  '| EVD-005 | complete | hold | run #29 |',
  '| MEM-004 | pending | state checks | - |',
  '| RT-001 | blocked | websocket | user decision |',
].join('\n');

const STATUS = [
  '## Tasks',
  '',
  '- Complete: BOOT-001, EVD-005.',
  '- Pending: MEM-004.',
  '- Blocked on user decisions: RT-001.',
  '',
].join('\n');

const ev = (over) => ({ schema_version: '1.0.0', id: 'x', timestamp: '2026-12-05T00:00:00Z', agent: { name: 'A' }, task_id: 'T', type: 'task.started', capture: 'summary-only', summary: 's', ...over });

test('parses the task table and completed ids', () => {
  assert.equal(parseTaskTable(TASKS).length, 4);
  assert.deepEqual(completedTaskIds(TASKS).sort(), ['BOOT-001', 'EVD-005']);
});

test('detects a completed task that has no task.completed event', () => {
  const events = [ev({ task_id: 'BOOT-001', type: 'task.completed' })];
  // EVD-005 is complete in the table but missing from the log.
  assert.deepEqual(tasksMissingCompletionEvents(TASKS, events), ['EVD-005']);
});

test('passes when every completed task has a completion event', () => {
  const events = [
    ev({ task_id: 'BOOT-001', type: 'task.completed' }),
    ev({ task_id: 'EVD-005', type: 'task.completed' }),
  ];
  assert.deepEqual(tasksMissingCompletionEvents(TASKS, events), []);
});

test('parses the status buckets without pulling in decision tokens', () => {
  const lists = parseStatusLists('- Complete: BOOT-001, EVD-005.\n- Pending: MEM-004.\n- Blocked on user decisions: EVD-002 (D-D), RT-001.\n\n');
  assert.deepEqual(lists.complete.sort(), ['BOOT-001', 'EVD-005']);
  assert.ok(lists.blocked.includes('RT-001'));
});

test('detects contradictory handoff buckets between status and tasks', () => {
  const badStatus = STATUS.replace('- Pending: MEM-004.', '- Pending: MEM-004, EVD-005.');
  const problems = crossReferenceStatus(TASKS, badStatus);
  assert.ok(problems.some((p) => /EVD-005/.test(p)));
});

test('clean status and tasks cross-reference with no problems', () => {
  assert.deepEqual(crossReferenceStatus(TASKS, STATUS), []);
});

test('detects a CI-verified SHA that no event backs', () => {
  const status = 'Last CI-verified commit: deadbeef1234 (run #99)';
  assert.ok(unevidencedCiRefs(status, []).some((p) => /deadbeef1234/.test(p)));
  const events = [ev({ commit_sha: 'deadbeef1234' })];
  assert.deepEqual(unevidencedCiRefs(status, events), []);
});

test('parses the application HEAD and flags a stale one', () => {
  const status = 'Last verified application code HEAD: 4a5bbbd974d793b97ea23cb52824491e87fdfa2a (run #29, pass)';
  assert.equal(parseAppHead(status), '4a5bbbd974d793b97ea23cb52824491e87fdfa2a');
  assert.deepEqual(staleApplicationHead({ recorded: '4a5bbbd', actual: '4a5bbbd974d793b97ea23cb52824491e87fdfa2a' }), []);
  assert.ok(staleApplicationHead({ recorded: '4a5bbbd', actual: 'ffffffffffffffffffffffffffffffffffffffff' }).length === 1);
});

test('the event validator rejects an invalid event type', () => {
  assert.ok(validateEvent(ev({ type: 'handoff.checkpoint' })).some((p) => /invalid type/.test(p)));
  assert.deepEqual(validateEvent(ev({ type: 'handoff.recovered' })), []);
});
