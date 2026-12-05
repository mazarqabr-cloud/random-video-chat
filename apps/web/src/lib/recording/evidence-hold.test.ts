import { describe, expect, it } from 'vitest';
import { holdAsEvidence, tryHoldAsEvidence, type MetadataStore } from './evidence-hold';
import { selectForDeletion, selectForQuotaRelief, type RecordingMetadata } from './archive';

const entry = (id: string, over: Partial<RecordingMetadata> = {}): RecordingMetadata => ({
  conversationId: id, startedAt: Number(id), endedAt: Number(id) + 100, state: 'complete',
  chunkCount: 3, bytes: 1000, wrappedKey: null, evidenceHold: false, ...over,
});

function memoryStore(entries: RecordingMetadata[]): MetadataStore & { entries: RecordingMetadata[]; writes: number } {
  const store = {
    entries,
    writes: 0,
    async listMetadata() { return store.entries.map((e) => ({ ...e })); },
    async putMetadata(meta: RecordingMetadata) {
      store.writes += 1;
      store.entries = store.entries.map((e) => (e.conversationId === meta.conversationId ? meta : e));
    },
  };
  return store;
}

describe('holdAsEvidence', () => {
  it('marks the reported conversation so rolling deletion skips it', async () => {
    const store = memoryStore(['1', '2', '3'].map((id) => entry(id)));
    const held = await holdAsEvidence(store, '1');
    expect(held?.evidenceHold).toBe(true);
    expect(selectForDeletion(store.entries, 2).map((e) => e.conversationId)).toEqual(['2']);
    expect(selectForQuotaRelief(store.entries, 10_000).map((e) => e.conversationId)).not.toContain('1');
  });

  it('returns null and writes nothing when this device has no recording', async () => {
    const store = memoryStore([entry('1')]);
    expect(await holdAsEvidence(store, 'missing')).toBeNull();
    expect(store.writes).toBe(0);
  });

  it('is idempotent for an already held recording', async () => {
    const store = memoryStore([entry('1', { evidenceHold: true })]);
    await holdAsEvidence(store, '1');
    expect(store.writes).toBe(0);
  });
});

describe('tryHoldAsEvidence', () => {
  it('reports a local storage failure so the UI can warn the user', async () => {
    const store: MetadataStore = {
      async listMetadata() { throw new Error('IndexedDB unavailable'); },
      async putMetadata() { throw new Error('unexpected write'); },
    };
    expect(await tryHoldAsEvidence(store, '1')).toEqual({ status: 'failed' });
  });

  it('distinguishes a missing local recording from a storage failure', async () => {
    expect(await tryHoldAsEvidence(memoryStore([]), 'missing')).toEqual({ status: 'not-found' });
  });
});
