/**
 * Device-local cache of the server-authoritative rolling-archive limit
 * (decision REC-003, user-approved 2026-12-06).
 *
 * REC-002 made the limit server configuration and deliberately pruned nothing
 * when `GET /api/v1/config` could not be reached. That left the local archive
 * able to grow past the limit during a long offline spell. The approved
 * behaviour is: remember the last successfully fetched valid limit on this
 * device, reuse it when the server is unreachable, and still prune nothing
 * when no valid value has ever been received.
 *
 * Deliberate constraints:
 * - The accepted range mirrors the server's own validation
 *   (`intInRange(RECORDING_ARCHIVE_LIMIT, 1, 100)` in
 *   `apps/api/src/config/env.validation.ts`). A value outside it is never
 *   saved and never used, whoever produced it.
 * - Nothing here is a default. An absent or corrupted entry yields null, and
 *   a null limit prunes nothing. There is no client-side fallback of 10.
 * - The value is ordinary non-secret configuration, but it stays device-local:
 *   never written to a URL, a log, analytics or server-side user data.
 * - Every storage access is wrapped. Private-mode, disabled-storage and
 *   quota errors must not break a call.
 */

export const ARCHIVE_LIMIT_STORAGE_KEY = 'rvc.recording.archiveLimit';

/** The server's accepted range; keep in step with env.validation.ts. */
export const MIN_ARCHIVE_LIMIT = 1;
export const MAX_ARCHIVE_LIMIT = 100;

export function isValidArchiveLimit(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= MIN_ARCHIVE_LIMIT &&
    value <= MAX_ARCHIVE_LIMIT
  );
}

/** Returns the Storage object, or null when storage is unavailable. */
function storage(): Storage | null {
  try {
    const candidate = (globalThis as { localStorage?: Storage }).localStorage;
    return candidate ?? null;
  } catch {
    // Accessing localStorage itself throws in some privacy configurations.
    return null;
  }
}

/**
 * Persists a limit received from the server. Only a value inside the server's
 * accepted range is stored. Returns whether it was written; callers ignore the
 * result because a storage failure must never interrupt a call.
 */
export function saveArchiveLimit(value: unknown): boolean {
  if (!isValidArchiveLimit(value)) return false;
  const store = storage();
  if (!store) return false;
  try {
    store.setItem(ARCHIVE_LIMIT_STORAGE_KEY, String(value));
    return true;
  } catch {
    return false;
  }
}

/**
 * Reads the last valid limit saved on this device, or null when there is none.
 * Anything malformed or out of range is treated as absent, so corrupted data
 * can never authorise a deletion.
 */
export function loadArchiveLimit(): number | null {
  const store = storage();
  if (!store) return null;
  let raw: string | null;
  try {
    raw = store.getItem(ARCHIVE_LIMIT_STORAGE_KEY);
  } catch {
    return null;
  }
  if (raw === null || !/^\d+$/.test(raw.trim())) return null;
  const parsed = Number(raw.trim());
  return isValidArchiveLimit(parsed) ? parsed : null;
}

/** Removes the cached limit. Used by tests and by any future reset flow. */
export function clearArchiveLimit(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(ARCHIVE_LIMIT_STORAGE_KEY);
  } catch {
    // Nothing to do: an unremovable entry is still validated on read.
  }
}

/**
 * The single entry point used by the archive code.
 *
 * - A valid freshly fetched limit is saved and returned.
 * - An absent or invalid fetched limit (server unreachable, or a malformed
 *   response) falls back to the last valid saved value.
 * - When neither exists the result is null, and a null limit prunes nothing.
 */
export function resolveArchiveLimit(fetched: unknown): number | null {
  if (isValidArchiveLimit(fetched)) {
    saveArchiveLimit(fetched);
    return fetched;
  }
  return loadArchiveLimit();
}
