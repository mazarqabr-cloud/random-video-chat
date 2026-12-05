import { BadRequestException, ConflictException, Inject, Injectable } from '@nestjs/common';
import type { MatchFilters, MatchStatus } from '@rvc/contracts';
import { DatabaseService } from '../../database/database.service';
import { UsersService } from '../users/users.service';
import { CallsService } from '../calls/calls.service';
import { MATCH_STORE, MatchStore, QueueEntry } from './match-store';

const STALE_MS = 60_000;

@Injectable()
export class MatchingService {
  constructor(
    @Inject(MATCH_STORE) private readonly store: MatchStore,
    private readonly db: DatabaseService,
    private readonly users: UsersService,
    private readonly calls: CallsService,
  ) {}

  /**
   * Joins the queue, or pairs immediately with a waiting user. Filters apply to
   * this match only; an active call is never affected.
   */
  async join(userId: string, filters: MatchFilters): Promise<MatchStatus> {
    if (!filters.countryCode || !/^[A-Za-z]{2}$/.test(filters.countryCode)) {
      throw new BadRequestException({ error: { code: 'COUNTRY_REQUIRED', message: 'Country filter is required' } });
    }
    if (filters.cityName && !filters.regionCode) {
      throw new BadRequestException({ error: { code: 'VALIDATION_FAILED', message: 'City requires a region' } });
    }
    const active = await this.calls.findActiveFor(userId);
    if (active) throw new ConflictException({ error: { code: 'ALREADY_QUEUED', message: 'Already in a call' } });
    if (await this.store.isQueued(userId)) {
      throw new ConflictException({ error: { code: 'ALREADY_QUEUED', message: 'Already queued' } });
    }

    const entry: QueueEntry = {
      userId,
      countryCode: filters.countryCode.toUpperCase(),
      regionCode: filters.regionCode ?? null,
      cityName: filters.cityName ?? null,
      queuedAt: Date.now(),
    };

    const partner = await this.store.claimPartner(entry);
    if (!partner) {
      await this.store.enqueue(entry);
      return { state: 'queued', queuedAt: new Date(entry.queuedAt).toISOString() };
    }

    // The claimed partner may have become unavailable between queueing and now.
    const partnerRow = await this.users.findById(partner.userId);
    if (!partnerRow || partnerRow.status !== 'active' || partnerRow.deleted_at) {
      return this.join(userId, filters);
    }
    const conversation = await this.calls.open(partner.userId, userId);
    return {
      state: 'matched',
      conversationId: conversation.id,
      peer: this.users.toPublic(partnerRow),
    };
  }

  async leave(userId: string): Promise<void> {
    await this.store.remove(userId);
  }

  async heartbeat(userId: string): Promise<void> {
    await this.store.heartbeat(userId);
  }

  async status(userId: string): Promise<MatchStatus> {
    const conversation = await this.calls.findActiveFor(userId);
    if (conversation) {
      const peerId = conversation.user_a === userId ? conversation.user_b : conversation.user_a;
      const peer = await this.users.findById(peerId);
      return {
        state: 'matched',
        conversationId: conversation.id,
        peer: peer ? this.users.toPublic(peer) : undefined,
      };
    }
    return (await this.store.isQueued(userId)) ? { state: 'queued' } : { state: 'idle' };
  }

  purgeStale(): Promise<number> {
    return this.store.purgeStale(STALE_MS);
  }
}
