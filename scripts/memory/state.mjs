// Pure, dependency-free cross-checks between the human-written memory
// projections (tasks.md, current-status.md) and the append-only event log.
// Used by check-state.mjs and the unit tests. Never imported by application
// code; the separation check forbids any reference from apps/ or packages/.

const TASK_ID = /\b[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)+\b/g;
const SHA = /\b[0-9a-f]{7,40}\b/g;

/** Parses the markdown task table into [{ id, state }] rows. */
export function parseTaskTable(md) {
  const rows = [];
  for (const line of String(md).split('\n')) {
    const m = line.match(/^\|\s*([A-Za-z0-9-]+)\s*\|\s*([^|]+?)\s*\|/);
    if (!m) continue;
    const id = m[1];
    if (id.toLowerCase() === 'id' || /^-+$/.test(id)) continue;
    rows.push({ id, state: m[2].trim() });
  }
  return rows;
}

/** Normalizes a free-text task state to one of complete | blocked | pending. */
export function bucketOf(state) {
  if (/^complete\b/i.test(state)) return 'complete';
  if (/\bblocked\b/i.test(state)) return 'blocked';
  return 'pending';
}

export function completedTaskIds(md) {
  return parseTaskTable(md).filter((r) => bucketOf(r.state) === 'complete').map((r) => r.id);
}

/**
 * Task ids marked complete in tasks.md that have no task.completed event in the
 * append-only log. A non-empty result means the projection claims work the
 * event history does not support.
 */
export function tasksMissingCompletionEvents(tasksMd, events) {
  const done = new Set(events.filter((e) => e.type === 'task.completed').map((e) => e.task_id));
  return completedTaskIds(tasksMd).filter((id) => !done.has(id));
}

/** Extracts the id lists under the Complete/Pending/Blocked bullets of current-status.md. */
export function parseStatusLists(statusMd) {
  const grab = (re) => {
    const m = String(statusMd).match(re);
    return m ? [...new Set(m[1].match(TASK_ID) || [])] : [];
  };
  return {
    complete: grab(/-\s*Complete:([\s\S]*?)(?:\n-\s|\n\n|$)/i),
    pending: grab(/-\s*Pending:([\s\S]*?)(?:\n-\s|\n\n|$)/i),
    blocked: grab(/-\s*Blocked[^:]*:([\s\S]*?)(?:\n-\s|\n\n|$)/i),
  };
}

/**
 * Contradictions between current-status.md task buckets and the tasks.md table.
 * Tokens that are not known task ids (for example decision ids like D-D) are
 * ignored. A non-empty result means the two handoff documents disagree.
 */
export function crossReferenceStatus(tasksMd, statusMd) {
  const table = parseTaskTable(tasksMd);
  const known = new Set(table.map((r) => r.id));
  const bucket = new Map(table.map((r) => [r.id, bucketOf(r.state)]));
  const lists = parseStatusLists(statusMd);
  const problems = [];
  for (const want of ['complete', 'pending', 'blocked']) {
    for (const id of lists[want]) {
      if (!known.has(id)) continue;
      const have = bucket.get(id);
      if (have !== want) problems.push(`${id}: current-status.md lists it as ${want} but tasks.md marks it ${have}`);
    }
  }
  return problems;
}

/**
 * Structural guards. The other checks parse markdown with regular expressions,
 * so a renamed heading or reshaped table would make them silently cover
 * nothing. These fail loudly instead.
 */
export function structuralProblems(tasksMd, statusMd) {
  const problems = [];
  if (parseTaskTable(tasksMd).length === 0) {
    problems.push('tasks.md: no task table rows parsed; the state check would silently cover nothing');
  }
  const lists = parseStatusLists(statusMd);
  if (!lists.complete.length && !lists.pending.length && !lists.blocked.length) {
    problems.push('current-status.md: no Complete/Pending/Blocked task lists parsed; the state check would silently cover nothing');
  }
  return problems;
}

/**
 * Task ids present in the tasks.md table but absent from every task list in
 * current-status.md. Catches a task added to one handoff document and
 * forgotten in the other.
 */
export function tasksMissingFromStatus(tasksMd, statusMd) {
  const lists = parseStatusLists(statusMd);
  const listed = new Set([...lists.complete, ...lists.pending, ...lists.blocked]);
  return parseTaskTable(tasksMd)
    .map((r) => r.id)
    .filter((id) => !listed.has(id))
    .map((id) => `${id}: in tasks.md but missing from every task list in current-status.md`);
}

/**
 * Commit SHAs that current-status.md presents as CI-verified but that appear in
 * no event. Guards against a status file citing a run that was never recorded.
 */
export function unevidencedCiRefs(statusMd, events) {
  const serialized = JSON.stringify(events);
  const problems = [];
  for (const line of String(statusMd).split('\n')) {
    if (!/CI-?verified|CI run|run #\d|application code HEAD/i.test(line)) continue;
    for (const sha of line.match(SHA) || []) {
      if (!serialized.includes(sha)) problems.push(`current-status.md cites ${sha} as CI-verified but no event references it`);
    }
  }
  return problems;
}

/** The application code HEAD current-status.md claims was verified, or null. */
export function parseAppHead(statusMd) {
  const m = String(statusMd).match(/Last verified application code HEAD:\s*([0-9a-f]{7,40})/i)
    || String(statusMd).match(/Last verified code HEAD:\s*([0-9a-f]{7,40})/i);
  return m ? m[1] : null;
}

/**
 * Flags a stale application HEAD: the recorded code HEAD and the actual latest
 * commit touching apps/ or packages/ refer to different commits. Prefix match
 * tolerates short vs full SHAs. Empty inputs are treated as unknown and skipped.
 */
export function staleApplicationHead({ recorded, actual }) {
  if (!recorded || !actual) return [];
  if (actual.startsWith(recorded) || recorded.startsWith(actual)) return [];
  return [`current-status.md records application HEAD ${recorded} but the latest apps/packages commit is ${actual}; re-verify before trusting the status file`];
}
