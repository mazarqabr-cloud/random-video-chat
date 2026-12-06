import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from './api';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:3001';

afterEach(() => { vi.unstubAllGlobals(); });

describe('api.clientConfig (REC-002)', () => {
  it('reads the archive limit from the server config endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true, status: 200, json: async () => ({ recordingArchiveLimit: 7 }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(api.clientConfig()).resolves.toEqual({ recordingArchiveLimit: 7 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE}/api/v1/config`);
  });

  it('surfaces a failure instead of inventing a limit', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false, status: 500, json: async () => ({ error: { code: 'INTERNAL' } }),
    }));
    await expect(api.clientConfig()).rejects.toBeInstanceOf(ApiError);
  });
});
