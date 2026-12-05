import { describe, expect, it } from 'vitest';
import {
  canBeEvidence, countsTowardArchive, isEligibleForRollingDelete,
  reconcileOnStartup, selectForDeletion, selectForQuotaRelief, type RecordingMetadata,
} from './archive';

const entry = (id: string, over: Partial<RecordingMetadata> = {}): RecordingMetadata => ({
  conversationId: id, startedAt: Number(id), endedAt: Number(id) + 100, state: 'complete',
  chunkCount: 3, bytes: 1000, wrappedKey: null, evidenceHold: false, ...over,
});

describe('rolling archive', () => {
  it('keeps the archive at the configured limit, deleting the oldest first', () => {
    const entries = ['1', '2', '3'].map((id) => entry(id));
    expect(selectForDeletion(entries, 2).map((e) => e.conversationId)).toEqual(['1']);
    expect(selectForDeletion(entries, 3)).toEqual([]);
  });

  it('never deletes evidence for an active report', () => {
    const entries = [entry('1', { evidenceHold: true }), entry('2'), entry('3')];
    expect(selectForDeletion(entries, 2).map((e) => e.conversationId)).toEqual(['2']);
  });

  it('excludes failed and incomplete recordings from the count and from evidence', () => {
    const failed = entry('1', { state: 'failed' });
    const incomplete = entry('2', { state: 'incomplete' });
    expect(countsTowardArchive(failed)).toBe(false);
    expect(countsTowardArchive(incomplete)).toBe(false);
    expect(canBeEvidence(failed)).toBe(false);
    expect(canBeEvidence(incomplete)).toBe(false);
    expect(isEligibleForRollingDelete(incomplete)).toBe(false);
    expect(selectForDeletion([failed, incomplete, entry('3')], 1)).toEqual([]);
  });

  it('frees enough space on quota pressure without touching evidence', () => {
    const entries = [entry('1', { evidenceHold: true, bytes: 5000 }), entry('2', { bytes: 1000 }), entry('3', { bytes: 1000 })];
    const freed = selectForQuotaRelief(entries, 1500);
    expect(freed.map((e) => e.conversationId)).toEqual(['2', '3']);
  });

  it('finalises interrupted recordings as incomplete on restart', () => {
    const [reconciled] = reconcileOnStartup([entry('1', { state: 'recording', endedAt: null })]);
    expect(reconciled.state).toBe('incomplete');
    expect(reconciled.endedAt).not.toBeNull();
    expect(canBeEvidence(reconciled)).toBe(false);
  });
});
