import { ForbiddenException, Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { AccessToken } from 'livekit-server-sdk';
import { randomUUID } from 'node:crypto';
import type { ConversationSummary, MediaGrant } from '@rvc/contracts';
import { APP_CONFIG, AppConfig } from '../../config/env.validation';
import { DatabaseService } from '../../database/database.service';
import { UsersService } from '../users/users.service';

export interface ConversationRow {
  id: string;
  user_a: string;
  user_b: string;
  room: string;
  started_at: Date;
  ended_at: Date | null;
}

const GRANT_TTL_SECONDS = 300;

@Injectable()
export class CallsService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly db: DatabaseService,
    private readonly users: UsersService,
  ) {}

  async open(userA: string, userB: string): Promise<ConversationRow> {
    const { rows } = await this.db.query<ConversationRow>(
      'INSERT INTO conversation (user_a, user_b, room) VALUES ($1, $2, $3) RETURNING *',
      [userA, userB, `rvc-${randomUUID()}`],
    );
    return rows[0];
  }

  async findActiveFor(userId: string): Promise<ConversationRow | null> {
    const { rows } = await this.db.query<ConversationRow>(
      'SELECT * FROM conversation WHERE ended_at IS NULL AND (user_a = $1 OR user_b = $1) ORDER BY started_at DESC LIMIT 1',
      [userId],
    );
    return rows[0] ?? null;
  }

  async get(conversationId: string): Promise<ConversationRow> {
    const { rows } = await this.db.query<ConversationRow>('SELECT * FROM conversation WHERE id = $1', [conversationId]);
    if (!rows[0]) throw new NotFoundException();
    return rows[0];
  }

  assertParticipant(conversation: ConversationRow, userId: string): void {
    if (conversation.user_a !== userId && conversation.user_b !== userId) throw new ForbiddenException();
  }

  peerOf(conversation: ConversationRow, userId: string): string {
    return conversation.user_a === userId ? conversation.user_b : conversation.user_a;
  }

  /** Short-lived grant scoped to one room and one identity. */
  async grant(conversationId: string, userId: string): Promise<MediaGrant> {
    if (!this.config.livekit) throw new ServiceUnavailableException('Media service is not configured');
    const conversation = await this.get(conversationId);
    this.assertParticipant(conversation, userId);
    if (conversation.ended_at) throw new ForbiddenException({ error: { code: 'NOT_IN_CALL', message: 'Call has ended' } });

    const token = new AccessToken(this.config.livekit.apiKey, this.config.livekit.apiSecret, {
      identity: userId,
      ttl: GRANT_TTL_SECONDS,
    });
    token.addGrant({
      room: conversation.room,
      roomJoin: true,
      roomCreate: true,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });
    return {
      url: this.config.livekit.url,
      token: await token.toJwt(),
      room: conversation.room,
      identity: userId,
      expiresAt: new Date(Date.now() + GRANT_TTL_SECONDS * 1000).toISOString(),
    };
  }

  async end(conversationId: string, userId: string): Promise<void> {
    const conversation = await this.get(conversationId);
    this.assertParticipant(conversation, userId);
    await this.db.query('UPDATE conversation SET ended_at = now() WHERE id = $1 AND ended_at IS NULL', [conversationId]);
  }

  /** Recent conversations, used by the report screen. */
  async recent(userId: string, limit: number): Promise<ConversationSummary[]> {
    const { rows } = await this.db.query<ConversationRow>(
      `SELECT * FROM conversation WHERE user_a = $1 OR user_b = $1 ORDER BY started_at DESC LIMIT $2`,
      [userId, limit],
    );
    const summaries: ConversationSummary[] = [];
    for (const row of rows) {
      const peer = await this.users.findById(this.peerOf(row, userId));
      summaries.push({
        id: row.id,
        peer: peer ? this.users.toPublic(peer) : { id: 'unknown', username: null, displayName: null, avatarKey: null },
        startedAt: row.started_at.toISOString(),
        endedAt: row.ended_at ? row.ended_at.toISOString() : null,
      });
    }
    return summaries;
  }
}
