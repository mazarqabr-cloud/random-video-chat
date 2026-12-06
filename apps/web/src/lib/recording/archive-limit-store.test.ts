import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ARCHIVE_LIMIT_STORAGE_KEY,
  clearArchiveLimit,
  isValidArchiveLimit,
  loadArchiveLimit,
  resolveArchiveLimit,
  saveArchiveLimit,
} from './archive-limit-store';
import { selectForServerLimit, type RecordingMetadata } from './archive';

const entry = (id: string, over: Partial<RecordingMetadata> = {}): RecordingMetadata => ({
  conversationId: id, startedAt: Number(id), endedAt: Number(id) + 100, state: 'complete',
  chunkCount: 3, bytes: 1000, wrappedKey: null, evidenceHold: false, ...over,
});

/** Eleven complete recordings: one over a limit of 10, three over a limit of 8. */
const manyEntries = Array.from({ length: 11 }, (_, i) => entry(String(i + 1)));

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('archive limit validation (REC-003)', () => {
  it('accepts only integers inside the server range 1..100', () => {
    expect(isValidArchiveLimit(1)).toBe(true);
    expect(isValidArchiveLimit(10)).toBe(true);
    expect(isValidArchiveLimit(100)).toBe(true);
    expect(isValidArchiveLimit(0)).toBe(false);
    expect(isValidArchiveLimit(101)).toBe(false);
    expect(isValidArchiveLimit(-5)).toBe(false);
    expect(isValidArchiveLimit(2.5)).toBe(false);
    expect(isValidArchiveLimit(Number.NaN)).toBe(false);
    expect(isValidArchiveLimit(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isValidArchiveLimit('7')).toBe(false);
    expect(isValidArchiveLimit(null)).toBe(false);
    expect(isValidArchiveLimit(undefined)).toBe(false);
    expect(isValidArchiveLimit({ recordingArchiveLimit: 7 })).toBe(false);
  });
});

describe('successful persistence (REC-003)', () => {
  it('saves a valid fetched limit and reads it back', () => {
    expect(resolveArchiveLimit(7)).toBe(7);
    expect(localStorage.getItem(ARCHIVE_LIMIT_STORAGE_KEY)).toBe('7');
    expect(loadArchiveLimit()).toBe(7);
  });

  it('persists the boundary values the server accepts', () => {
    expect(resolveArchiveLimit(1)).toBe(1);
    expect(loadArchiveLimit()).toBe(1);
    expect(resolveArchiveLimit(100)).toBe(100);
    expect(loadArchiveLimit()).toBe(100);
  });

  it('replaces the stored value when the server sends a new one', () => {
    resolveArchiveLimit(10);
    expect(resolveArchiveLimit(4)).toBe(4);
    expect(loadArchiveLimit()).toBe(4);
  });

  it('never stores an invalid server response', () => {
    for (const bad of [0, 101, 2.5, -1, '9', null, undefined, {}]) {
      expect(saveArchiveLimit(bad)).toBe(false);
    }
    expect(localStorage.getItem(ARCHIVE_LIMIT_STORAGE_KEY)).toBeNull();
  });
});

describe('offline reuse (REC-003)', () => {
  it('uses the last successfully saved limit when the fetch failed', () => {
    resolveArchiveLimit(8);
    // A failed fetch reaches the archive as null (REC-002 contract).
    expect(resolveArchiveLimit(null)).toBe(8);
    expect(selectForServerLimit(manyEntries, null).map((e) => e.conversationId)).toEqual(['1', '2', '3']);
  });

  it('keeps reusing the saved limit across repeated failures', () => {
    resolveArchiveLimit(10);
    expect(resolveArchiveLimit(null)).toBe(10);
    expect(resolveArchiveLimit(null)).toBe(10);
    expect(selectForServerLimit(manyEntries, null).map((e) => e.conversationId)).toEqual(['1']);
  });

  it('still protects evidence holds when pruning with the cached limit', () => {
    resolveArchiveLimit(10);
    const withHold = [entry('1', { evidenceHold: true }), ...manyEntries.slice(1)];
    const deleted = selectForServerLimit(withHold, null);
    expect(deleted.map((e) => e.conversationId)).toEqual(['2']);
    expect(deleted.some((e) => e.evidenceHold)).toBe(false);
  });

  it('an invalid server response falls back to the saved limit, it does not clear it', () => {
    resolveArchiveLimit(6);
    expect(resolveArchiveLimit(0)).toBe(6);
    expect(resolveArchiveLimit(101)).toBe(6);
    expect(loadArchiveLimit()).toBe(6);
  });
});

describe('first use offline (REC-003)', () => {
  it('deletes nothing when no limit has ever been received', () => {
    expect(loadArchiveLimit()).toBeNull();
    expect(resolveArchiveLimit(null)).toBeNull();
    expect(selectForServerLimit(manyEntries, null)).toEqual([]);
  });
});

describe('corrupted stored data never triggers deletion (REC-003)', () => {
  it('treats malformed or out-of-range stored values as absent', () => {
    for (const bad of ['', '   ', 'abc', '0', '101', '-3', '2.5', 'NaN', '{"limit":10}', '10x', '1e2']) {
      localStorage.setItem(ARCHIVE_LIMIT_STORAGE_KEY, bad);
      expect(loadArchiveLimit()).toBeNull();
      expect(resolveArchiveLimit(null)).toBeNull();
      expect(selectForServerLimit(manyEntries, null)).toEqual([]);
    }
  });

  it('a corrupted entry is replaced by the next valid server value', () => {
    localStorage.setItem(ARCHIVE_LIMIT_STORAGE_KEY, 'corrupted');
    expect(resolveArchiveLimit(5)).toBe(5);
    expect(loadArchiveLimit()).toBe(5);
  });

  it('clearArchiveLimit removes the cached value', () => {
    resolveArchiveLimit(9);
    clearArchiveLimit();
    expect(loadArchiveLimit()).toBeNull();
  });
});

describe('storage failures do not break the call (REC-003)', () => {
  it('survives a localStorage that throws on write', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => { throw new Error('QuotaExceededError'); },
      removeItem: () => undefined,
    });
    expect(() => saveArchiveLimit(10)).not.toThrow();
    expect(saveArchiveLimit(10)).toBe(false);
    expect(resolveArchiveLimit(10)).toBe(10);
    expect(selectForServerLimit(manyEntries, 10).map((e) => e.conversationId)).toEqual(['1']);
  });

  it('survives a localStorage that throws on read', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('SecurityError'); },
      setItem: () => undefined,
      removeItem: () => undefined,
    });
    expect(() => loadArchiveLimit()).not.toThrow();
    expect(loadArchiveLimit()).toBeNull();
    expect(selectForServerLimit(manyEntries, null)).toEqual([]);
  });

  it('survives storage being absent entirely, as on the server render', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(saveArchiveLimit(10)).toBe(false);
    expect(loadArchiveLimit()).toBeNull();
    expect(resolveArchiveLimit(10)).toBe(10);
    expect(resolveArchiveLimit(null)).toBeNull();
    expect(() => clearArchiveLimit()).not.toThrow();
  });
});
