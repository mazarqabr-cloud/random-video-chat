import { describe, expect, it } from 'vitest';
import { detectRecordingCapability } from './capability';

const android = {
  hasMediaRecorder: true, hasOpfs: true, hasIndexedDb: true, hasWebCrypto: true,
  userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/120', maxTouchPoints: 5,
};
const ios = {
  hasMediaRecorder: true, hasOpfs: false, hasIndexedDb: true, hasWebCrypto: true,
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari', maxTouchPoints: 5,
};

describe('recording capability', () => {
  it('supports Android Chrome with OPFS', () => {
    const cap = detectRecordingCapability(android);
    expect(cap.supported).toBe(true);
    expect(cap.storage).toBe('opfs');
  });

  it('falls back to IndexedDB on iOS and flags the background limitation', () => {
    const cap = detectRecordingCapability(ios);
    expect(cap.supported).toBe(true);
    expect(cap.storage).toBe('indexeddb');
    expect(cap.reasons.join(' ')).toMatch(/native wrapper/);
  });

  it('never claims background recording on any web platform', () => {
    expect(detectRecordingCapability(android).backgroundRecording).toBe(false);
    expect(detectRecordingCapability(ios).backgroundRecording).toBe(false);
  });

  it('reports unsupported when a prerequisite is missing', () => {
    expect(detectRecordingCapability({ ...android, hasMediaRecorder: false }).supported).toBe(false);
    expect(detectRecordingCapability({ ...android, hasWebCrypto: false }).supported).toBe(false);
    const noStorage = detectRecordingCapability({ ...android, hasOpfs: false, hasIndexedDb: false });
    expect(noStorage.supported).toBe(false);
    expect(noStorage.storage).toBe('none');
  });
});
