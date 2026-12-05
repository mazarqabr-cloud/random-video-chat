import type { RecordingMetadata } from './archive';

export interface MetadataStore {
  listMetadata(): Promise<RecordingMetadata[]>;
  putMetadata(meta: RecordingMetadata): Promise<void>;
}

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
