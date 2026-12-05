import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { APP_CONFIG, AppConfig } from '../../config/env.validation';

export interface QueueEntry {
  userId: string;
  countryCode: string;
  regionCode: string | null;
  cityName: string | null;
  queuedAt: number;
}

/**
 * Queue storage. Redis is used when configured; otherwise an in-process store
 * keeps development and tests working. Claiming a partner is atomic in both.
 */
export interface MatchStore {
  enqueue(entry: QueueEntry): Promise<void>;
  remove(userId: string): Promise<void>;
  isQueued(userId: string): Promise<boolean>;
  /** Atomically removes and returns the oldest compatible waiting user. */
  claimPartner(entry: QueueEntry): Promise<QueueEntry | null>;
  heartbeat(userId: string): Promise<void>;
  purgeStale(maxAgeMs: number): Promise<number>;
}

const KEY = 'rvc:queue';
const STALE_SCRIPT = `
local key = KEYS[1]
local cutoff = tonumber(ARGV[1])
local removed = 0
for _, field in ipairs(redis.call('HKEYS', key)) do
  local raw = redis.call('HGET', key, field)
  if raw then
    local entry = cjson.decode(raw)
    if tonumber(entry.queuedAt) < cutoff then
      redis.call('HDEL', key, field)
      removed = removed + 1
    end
  end
end
return removed`;

/**
 * Lua keeps scan-and-claim atomic, so two simultaneous joins can never claim
 * the same waiting user and nobody can match themselves.
 */
const CLAIM_SCRIPT = `
local key = KEYS[1]
local selfId = ARGV[1]
local country = ARGV[2]
local region = ARGV[3]
local city = ARGV[4]
local cutoff = tonumber(ARGV[5])
local best = nil
local bestField = nil
for _, field in ipairs(redis.call('HKEYS', key)) do
  local raw = redis.call('HGET', key, field)
  if raw then
    local entry = cjson.decode(raw)
    if field == selfId or tonumber(entry.queuedAt) < cutoff then
      if tonumber(entry.queuedAt) < cutoff then redis.call('HDEL', key, field) end
    else
      local ok = entry.countryCode == country
      if ok and region ~= '' and entry.regionCode ~= region then ok = false end
      if ok and city ~= '' and entry.cityName ~= city then ok = false end
      if ok and (best == nil or tonumber(entry.queuedAt) < tonumber(best.queuedAt)) then
        best = entry
        bestField = field
      end
    end
  end
end
if bestField == nil then return nil end
redis.call('HDEL', key, bestField)
return cjson.encode(best)`;

@Injectable()
export class RedisMatchStore implements MatchStore, OnModuleDestroy {
  private readonly logger = new Logger(RedisMatchStore.name);
  private readonly redis: Redis | null;
  private readonly memory = new Map<string, QueueEntry>();

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.redis = config.redisUrl ? new Redis(config.redisUrl, { maxRetriesPerRequest: 2, lazyConnect: false }) : null;
    if (!this.redis) this.logger.warn('REDIS_URL is not set; using the in-process queue (single instance only).');
    this.redis?.on('error', (err) => this.logger.error(`Redis error: ${err.message}`));
  }

  async enqueue(entry: QueueEntry): Promise<void> {
    if (this.redis) await this.redis.hset(KEY, entry.userId, JSON.stringify(entry));
    else this.memory.set(entry.userId, entry);
  }

  async remove(userId: string): Promise<void> {
    if (this.redis) await this.redis.hdel(KEY, userId);
    else this.memory.delete(userId);
  }

  async isQueued(userId: string): Promise<boolean> {
    if (this.redis) return (await this.redis.hexists(KEY, userId)) === 1;
    return this.memory.has(userId);
  }

  async claimPartner(entry: QueueEntry, maxAgeMs = 60_000): Promise<QueueEntry | null> {
    const cutoff = Date.now() - maxAgeMs;
    if (this.redis) {
      const raw = (await this.redis.eval(
        CLAIM_SCRIPT, 1, KEY, entry.userId, entry.countryCode,
        entry.regionCode ?? '', entry.cityName ?? '', String(cutoff),
      )) as string | null;
      return raw ? (JSON.parse(raw) as QueueEntry) : null;
    }
    let best: QueueEntry | null = null;
    for (const [id, candidate] of this.memory) {
      if (candidate.queuedAt < cutoff) { this.memory.delete(id); continue; }
      if (id === entry.userId) continue;
      if (candidate.countryCode !== entry.countryCode) continue;
      if (entry.regionCode && candidate.regionCode !== entry.regionCode) continue;
      if (entry.cityName && candidate.cityName !== entry.cityName) continue;
      if (!best || candidate.queuedAt < best.queuedAt) best = candidate;
    }
    if (best) this.memory.delete(best.userId);
    return best;
  }

  async heartbeat(userId: string): Promise<void> {
    const now = Date.now();
    if (this.redis) {
      const raw = await this.redis.hget(KEY, userId);
      if (!raw) return;
      const entry = JSON.parse(raw) as QueueEntry;
      entry.queuedAt = now;
      await this.redis.hset(KEY, userId, JSON.stringify(entry));
      return;
    }
    const entry = this.memory.get(userId);
    if (entry) entry.queuedAt = now;
  }

  async purgeStale(maxAgeMs: number): Promise<number> {
    const cutoff = Date.now() - maxAgeMs;
    if (this.redis) return (await this.redis.eval(STALE_SCRIPT, 1, KEY, String(cutoff))) as number;
    let removed = 0;
    for (const [id, entry] of this.memory) if (entry.queuedAt < cutoff) { this.memory.delete(id); removed += 1; }
    return removed;
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis?.quit().catch(() => undefined);
  }
}

export const MATCH_STORE = 'MATCH_STORE';
