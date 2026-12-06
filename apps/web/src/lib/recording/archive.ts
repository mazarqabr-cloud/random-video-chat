import type { WrappedKey } from './crypto';

export type RecordingState = 'recording' | 'complete' | 'incomplete' | 'failed';

export interface RecordingMetadata {
  conversationId: string;
  startedAt: number;
  endedAt: number | null;
  state: RecordingState;
  chunkCount: number;
  bytes: number;
  wrappedKey: WrappedKey | null;
  evidenceHold: boolean;
}

/**
 * Rolling-archive bookkeeping. Only complete, non-evidence recordings count
 * toward the limit and only they may be deleted, oldest first.
 */
export function isEligibleForRollingDelete(entry: RecordingMetadata): boolean {
  return entry.state === 'complete' && !entry.evidenceHold;
}

export function countsTowardArchive(entry: RecordingMetadata): boolean {
  return entry.state === 'complete';
}

export function selectForDeletion(entries: RecordingMetadata[], limit: number): RecordingMetadata[] {
  const counted = entries.filter(countsTowardArchive);
  const overflow = counted.length - limit;
  if (overflow <= 0) return [];
  return entries
    .filter(isEligibleForRollingDelete)
    .sort((a, b) => a.startedAt - b.startedAt)
    .slice(0, overflow);
}

/**
 * The archive limit is server configuration (REC-002). When it could not be
 * fetched the client deletes nothing: a guessed limit could destroy a
 * recording the server would have kept. There is no client-side default.
 */
export function selectForServerLimit(entries: RecordingMetadata[], limit: number | null): RecordingMetadata[] {
  if (limit === null || !Number.isInteger(limit) || limit < 1) return [];
  return selectForDeletion(entries, limit);
}

/** Under storage pressure, free the oldest eligible recordings first. */
export function selectForQuotaRelief(entries: RecordingMetadata[], bytesNeeded: number): RecordingMetadata[] {
  const selected: RecordingMetadata[] = [];
  let freed = 0;
  for (const entry of entries.filter(isEligibleForRollingDelete).sort((a, b) => a.startedAt - b.startedAt)) {
    if (freed >= bytesNeeded) break;
    selected.push(entry);
    freed += entry.bytes;
  }
  return selected;
}

/** Interrupted recordings are finalised as incomplete and never offered as evidence. */
export function reconcileOnStartup(entries: RecordingMetadata[]): RecordingMetadata[] {
  return entries.map((entry) =>
    entry.state === 'recording' ? { ...entry, state: 'incomplete', endedAt: entry.endedAt ?? Date.now() } : entry,
  );
}

export function canBeEvidence(entry: RecordingMetadata): boolean {
  return entry.state === 'complete' && entry.chunkCount > 0;
}
