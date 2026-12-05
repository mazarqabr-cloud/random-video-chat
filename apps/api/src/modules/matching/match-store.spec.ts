import { RedisMatchStore, QueueEntry } from './match-store';
import type { AppConfig } from '../../config/env.validation';

const config = { redisUrl: null } as AppConfig;
const entry = (userId: string, over: Partial<QueueEntry> = {}): QueueEntry => ({
  userId, countryCode: 'IR', regionCode: null, cityName: null, queuedAt: Date.now(), ...over,
});

describe('in-process match store', () => {
  let store: RedisMatchStore;
  beforeEach(() => { store = new RedisMatchStore(config); });

  it('never matches a user with themselves', async () => {
    await store.enqueue(entry('u1'));
    expect(await store.claimPartner(entry('u1'))).toBeNull();
  });

  it('claims the longest waiting compatible user exactly once', async () => {
    await store.enqueue(entry('old', { queuedAt: Date.now() - 5000 }));
    await store.enqueue(entry('new'));
    const first = await store.claimPartner(entry('seeker'));
    expect(first?.userId).toBe('old');
    const second = await store.claimPartner(entry('seeker2'));
    expect(second?.userId).toBe('new');
    expect(await store.claimPartner(entry('seeker3'))).toBeNull();
  });

  it('respects mandatory country and cascading filters', async () => {
    await store.enqueue(entry('other-country', { countryCode: 'KG' }));
    expect(await store.claimPartner(entry('seeker', { countryCode: 'IR' }))).toBeNull();
    await store.enqueue(entry('same-region', { regionCode: '07', cityName: 'Tehran' }));
    expect(await store.claimPartner(entry('seeker', { regionCode: '08' }))).toBeNull();
    const match = await store.claimPartner(entry('seeker', { regionCode: '07', cityName: 'Tehran' }));
    expect(match?.userId).toBe('same-region');
  });

  it('ignores and purges stale entries', async () => {
    await store.enqueue(entry('stale', { queuedAt: Date.now() - 120_000 }));
    expect(await store.claimPartner(entry('seeker'))).toBeNull();
    await store.enqueue(entry('stale2', { queuedAt: Date.now() - 120_000 }));
    expect(await store.purgeStale(60_000)).toBe(1);
  });

  it('tracks queue membership and removal', async () => {
    await store.enqueue(entry('u1'));
    expect(await store.isQueued('u1')).toBe(true);
    await store.remove('u1');
    expect(await store.isQueued('u1')).toBe(false);
  });
});
