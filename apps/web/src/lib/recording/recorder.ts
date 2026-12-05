import { encryptChunk, generateDataKey, wrapDataKey, type WrappedKey } from './crypto';
import type { RecordingMetadata } from './archive';

export interface ChunkStore {
  putChunk(conversationId: string, index: number, iv: string, data: ArrayBuffer): Promise<void>;
  putMetadata(meta: RecordingMetadata): Promise<void>;
}

/** IndexedDB-backed store used on every browser; OPFS can be added behind the same interface. */
export class IndexedDbStore implements ChunkStore {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private db(): Promise<IDBDatabase> {
    this.dbPromise ??= new Promise((resolve, reject) => {
      const req = indexedDB.open('rvc-recordings', 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('chunks');
        req.result.createObjectStore('meta', { keyPath: 'conversationId' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return this.dbPromise;
  }

  private async run<T>(store: 'chunks' | 'meta', mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await this.db();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  putChunk(conversationId: string, index: number, iv: string, data: ArrayBuffer): Promise<void> {
    return this.run('chunks', 'readwrite', (s) => s.put({ iv, data }, `${conversationId}:${index}`)).then(() => undefined);
  }

  putMetadata(meta: RecordingMetadata): Promise<void> {
    return this.run('meta', 'readwrite', (s) => s.put(meta)).then(() => undefined);
  }

  listMetadata(): Promise<RecordingMetadata[]> {
    return this.run('meta', 'readonly', (s) => s.getAll());
  }

  async deleteRecording(meta: RecordingMetadata): Promise<void> {
    for (let i = 0; i < meta.chunkCount; i += 1) await this.run('chunks', 'readwrite', (s) => s.delete(`${meta.conversationId}:${i}`));
    await this.run('meta', 'readwrite', (s) => s.delete(meta.conversationId));
  }
}

/**
 * Records a composed stream and encrypts each chunk as it arrives. The data key
 * is wrapped with the passphrase-derived key before any metadata is written.
 */
export class EncryptedRecorder {
  private recorder: MediaRecorder | null = null;
  private meta: RecordingMetadata;
  private index = 0;
  private pending: Promise<void> = Promise.resolve();
  private dataKey: CryptoKey | null = null;

  constructor(private readonly store: ChunkStore, private readonly conversationId: string) {
    this.meta = { conversationId, startedAt: Date.now(), endedAt: null, state: 'recording', chunkCount: 0, bytes: 0, wrappedKey: null, evidenceHold: false };
  }

  async start(stream: MediaStream, passphrase: string): Promise<void> {
    this.dataKey = await generateDataKey();
    const wrapped: WrappedKey = await wrapDataKey(this.dataKey, passphrase);
    this.meta = { ...this.meta, wrappedKey: wrapped };
    await this.store.putMetadata(this.meta);

    this.recorder = new MediaRecorder(stream);
    this.recorder.ondataavailable = (event) => {
      if (event.data.size === 0) return;
      this.pending = this.pending.then(async () => {
        const encrypted = await encryptChunk(this.dataKey!, await event.data.arrayBuffer());
        await this.store.putChunk(this.conversationId, this.index, encrypted.iv, encrypted.data);
        this.index += 1;
        this.meta = { ...this.meta, chunkCount: this.index, bytes: this.meta.bytes + encrypted.data.byteLength };
        await this.store.putMetadata(this.meta);
      }).catch(async () => {
        this.meta = { ...this.meta, state: 'failed' };
        await this.store.putMetadata(this.meta).catch(() => undefined);
      });
    };
    this.recorder.start(5000);
  }

  async stop(): Promise<RecordingMetadata> {
    const recorder = this.recorder;
    if (recorder && recorder.state !== 'inactive') {
      await new Promise<void>((resolve) => { recorder.onstop = () => resolve(); recorder.stop(); });
    }
    await this.pending;
    const state = this.meta.state === 'failed' ? 'failed' : this.index > 0 ? 'complete' : 'failed';
    this.meta = { ...this.meta, state, endedAt: Date.now() };
    await this.store.putMetadata(this.meta);
    this.dataKey = null;
    return this.meta;
  }
}
