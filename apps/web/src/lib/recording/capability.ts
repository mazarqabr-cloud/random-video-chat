export interface RecordingCapability {
  supported: boolean;
  storage: 'opfs' | 'indexeddb' | 'none';
  backgroundRecording: boolean;
  reasons: string[];
}

const isIosBrowser = (ua: string, maxTouchPoints: number): boolean =>
  /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && maxTouchPoints > 1);

/**
 * Platform capability adapter. Nothing is reported as supported without a real
 * feature check. iOS browsers never claim background recording.
 */
export function detectRecordingCapability(env: {
  hasMediaRecorder: boolean;
  hasOpfs: boolean;
  hasIndexedDb: boolean;
  hasWebCrypto: boolean;
  userAgent: string;
  maxTouchPoints: number;
}): RecordingCapability {
  const reasons: string[] = [];
  if (!env.hasMediaRecorder) reasons.push('MediaRecorder is unavailable');
  if (!env.hasWebCrypto) reasons.push('Web Crypto is unavailable');
  const storage: RecordingCapability['storage'] = env.hasOpfs ? 'opfs' : env.hasIndexedDb ? 'indexeddb' : 'none';
  if (storage === 'none') reasons.push('No private storage is available');
  const ios = isIosBrowser(env.userAgent, env.maxTouchPoints);
  if (ios) reasons.push('iOS browsers suspend recording in the background; a native wrapper is required');
  return {
    supported: env.hasMediaRecorder && env.hasWebCrypto && storage !== 'none',
    storage,
    backgroundRecording: false, // never claimed on the web
    reasons,
  };
}

export function detectFromWindow(): RecordingCapability {
  if (typeof window === 'undefined') {
    return { supported: false, storage: 'none', backgroundRecording: false, reasons: ['Server-side render'] };
  }
  return detectRecordingCapability({
    hasMediaRecorder: typeof window.MediaRecorder !== 'undefined',
    hasOpfs: typeof navigator.storage?.getDirectory === 'function',
    hasIndexedDb: typeof window.indexedDB !== 'undefined',
    hasWebCrypto: typeof crypto !== 'undefined' && typeof crypto.subtle !== 'undefined',
    userAgent: navigator.userAgent,
    maxTouchPoints: navigator.maxTouchPoints ?? 0,
  });
}
