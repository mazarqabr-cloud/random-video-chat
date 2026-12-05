/**
 * Per-recording AES-256-GCM data keys. The data key is wrapped with a key
 * derived from the user's recovery passphrase (PBKDF2-SHA-256). Plaintext keys
 * and the passphrase are never persisted, and nothing is sent to the server.
 */
export const PBKDF2_ITERATIONS = 310_000;
const IV_BYTES = 12;
const SALT_BYTES = 16;

export interface WrappedKey {
  salt: string;
  iv: string;
  ciphertext: string;
  iterations: number;
}

/** Web Crypto's BufferSource overloads require a concrete ArrayBuffer. */
const bufferOf = (bytes: Uint8Array): ArrayBuffer => bytes.slice().buffer;

export const toB64 = (bytes: ArrayBuffer | Uint8Array): string => {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = '';
  for (const byte of view) binary += String.fromCharCode(byte);
  return btoa(binary);
};

export const fromB64 = (value: string): Uint8Array =>
  Uint8Array.from(atob(value), (char) => char.charCodeAt(0));

export function randomBytes(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

export async function generateDataKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
}

async function deriveKek(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: bufferOf(salt), iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['wrapKey', 'unwrapKey'],
  );
}

export async function wrapDataKey(dataKey: CryptoKey, passphrase: string): Promise<WrappedKey> {
  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const kek = await deriveKek(passphrase, salt, PBKDF2_ITERATIONS);
  const wrapped = await crypto.subtle.wrapKey('raw', dataKey, kek, { name: 'AES-GCM', iv: bufferOf(iv) });
  return { salt: toB64(salt), iv: toB64(iv), ciphertext: toB64(wrapped), iterations: PBKDF2_ITERATIONS };
}

export async function unwrapDataKey(wrapped: WrappedKey, passphrase: string): Promise<CryptoKey> {
  const kek = await deriveKek(passphrase, fromB64(wrapped.salt), wrapped.iterations);
  return crypto.subtle.unwrapKey(
    'raw',
    bufferOf(fromB64(wrapped.ciphertext)),
    kek,
    { name: 'AES-GCM', iv: bufferOf(fromB64(wrapped.iv)) },
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  );
}

export interface EncryptedChunk { iv: string; data: ArrayBuffer }

export async function encryptChunk(key: CryptoKey, plaintext: ArrayBuffer): Promise<EncryptedChunk> {
  const iv = randomBytes(IV_BYTES);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: bufferOf(iv) }, key, plaintext);
  return { iv: toB64(iv), data };
}

export async function decryptChunk(key: CryptoKey, chunk: EncryptedChunk): Promise<ArrayBuffer> {
  return crypto.subtle.decrypt({ name: 'AES-GCM', iv: bufferOf(fromB64(chunk.iv)) }, key, chunk.data);
}
