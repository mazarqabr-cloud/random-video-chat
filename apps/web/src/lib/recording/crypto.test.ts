import { webcrypto } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { decryptChunk, encryptChunk, generateDataKey, unwrapDataKey, wrapDataKey } from './crypto';

beforeAll(() => {
  if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
  if (typeof globalThis.btoa !== 'function') {
    globalThis.btoa = (s: string) => Buffer.from(s, 'binary').toString('base64');
    globalThis.atob = (s: string) => Buffer.from(s, 'base64').toString('binary');
  }
});

const sample = () => new TextEncoder().encode('conversation chunk payload').buffer;

describe('recording encryption', () => {
  it('round-trips a chunk', async () => {
    const key = await generateDataKey();
    const encrypted = await encryptChunk(key, sample());
    const decrypted = await decryptChunk(key, encrypted);
    expect(new TextDecoder().decode(decrypted)).toBe('conversation chunk payload');
  });

  it('produces different ciphertext for the same input', async () => {
    const key = await generateDataKey();
    const a = await encryptChunk(key, sample());
    const b = await encryptChunk(key, sample());
    expect(a.iv).not.toBe(b.iv);
    expect(new Uint8Array(a.data)).not.toEqual(new Uint8Array(b.data));
  });

  it('fails to decrypt with the wrong key', async () => {
    const encrypted = await encryptChunk(await generateDataKey(), sample());
    await expect(decryptChunk(await generateDataKey(), encrypted)).rejects.toThrow();
  });

  it('detects tampering through the GCM tag', async () => {
    const key = await generateDataKey();
    const encrypted = await encryptChunk(key, sample());
    const bytes = new Uint8Array(encrypted.data);
    bytes[0] ^= 0xff;
    await expect(decryptChunk(key, { iv: encrypted.iv, data: bytes.buffer })).rejects.toThrow();
  });

  it('wraps and unwraps a data key with the recovery passphrase', async () => {
    const key = await generateDataKey();
    const encrypted = await encryptChunk(key, sample());
    const wrapped = await wrapDataKey(key, 'correct horse battery staple');
    const restored = await unwrapDataKey(wrapped, 'correct horse battery staple');
    expect(new TextDecoder().decode(await decryptChunk(restored, encrypted))).toBe('conversation chunk payload');
  });

  it('refuses to unwrap with the wrong passphrase', async () => {
    const wrapped = await wrapDataKey(await generateDataKey(), 'right passphrase');
    await expect(unwrapDataKey(wrapped, 'wrong passphrase')).rejects.toThrow();
  });
});
