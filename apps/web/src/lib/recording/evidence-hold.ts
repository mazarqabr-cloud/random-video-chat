import type { RecordingMetadata } from './archive';

export interface MetadataStore {
  listMetadata(): Promise<RecordingMetadata[]>;
  putMetadata(meta: RecordingMetadata): Promise<void>;
}

export type EvidenceHoldResult =
  | { status: 'held'; entry: RecordingMetadata }
  | { status: 'not-found' }
  | { status: 'failed' };

/**
 * Marks the local recording of a reported conversation as evidence so the
 * rolling archive and quota relief never delete it (confirmed requirement:
 * evidence for active reports is protected from deletion). Returns the held
 * entry, or null when this device has no recording for the conversation.
 * Releasing the hold when a report is resolved is not implemented yet.
 */
export async function holdAsEvidence(store: MetadataStore, conversationId: string): Promise<RecordingMetadata | null> {
  const entry = (await store.listMetadata()).find((e) => e.conversationId === conversationId);
  if (!entry) return null;
  if (entry.evidenceHold) return entry;
  const held: RecordingMetadata = { ...entry, evidenceHold: true };
  await store.putMetadata(held);
  return held;
}

/**
 * UI-safe wrapper. Reporting has already succeeded when this runs, so a local
 * storage error must not turn the submission into a generic failure that
 * encourages a duplicate retry. Return an explicit status so the UI can warn
 * the user while preserving the server-created report.
 */
export async function tryHoldAsEvidence(store: MetadataStore, conversationId: string): Promise<EvidenceHoldResult> {
  try {
    const entry = await holdAsEvidence(store, conversationId);
    return entry ? { status: 'held', entry } : { status: 'not-found' };
  } catch {
    return { status: 'failed' };
  }
}
