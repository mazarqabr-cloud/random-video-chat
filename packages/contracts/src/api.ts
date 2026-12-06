import type { Locale } from './locales';

export type UserStatus = 'active' | 'suspended' | 'banned' | 'pending_deletion' | 'deleted';
export type UserRole = 'user' | 'admin';

export interface PublicUser {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarKey: string | null;
}

export interface SelfUser extends PublicUser {
  role: UserRole;
  status: UserStatus;
  preferredLanguage: Locale | null;
  hasPassword: boolean;
  hasGoogle: boolean;
  pendingDeletionAt: string | null;
}

export interface AuthTokens {
  accessToken: string;
  expiresInSeconds: number;
}

export interface LocationValue {
  countryCode: string;
  regionCode: string | null;
  cityName: string | null;
  source: 'device' | 'manual';
  updatedAt: string;
}

/** Filters apply to the next match only; an active call is never interrupted. */
export interface MatchFilters {
  countryCode: string;
  regionCode?: string | null;
  cityName?: string | null;
}

export type MatchState = 'idle' | 'queued' | 'matched';

export interface MatchStatus {
  state: MatchState;
  conversationId?: string;
  peer?: PublicUser;
  queuedAt?: string;
}

export interface MediaGrant {
  url: string;
  token: string;
  room: string;
  identity: string;
  expiresAt: string;
}

export interface ConversationSummary {
  id: string;
  peer: PublicUser;
  startedAt: string;
  endedAt: string | null;
}

export interface ViolationCategory {
  key: string;
  enabled: boolean;
}

export interface ReportInput {
  conversationId: string;
  categoryKey: string;
  description?: string;
}

export type ReportState = 'submitted' | 'evidence_pending' | 'under_review' | 'resolved' | 'rejected';

export interface ReportSummary {
  id: string;
  conversationId: string;
  categoryKey: string;
  state: ReportState;
  createdAt: string;
  evidenceProtected: boolean;
}

export interface EvidenceUploadTicket {
  reportId: string;
  uploadUrl: string;
  objectKey: string;
  expiresAt: string;
  maxBytes: number;
}

export interface ModerationAssessment {
  source: 'ai' | 'human';
  categoryKey: string | null;
  confidence: number | null;
  summary: string;
  requiresHumanReview: boolean;
}

/**
 * Server-authoritative settings the web client must not hard-code (REC-002).
 * Public: it carries no user data and the client needs it before any call.
 */
export interface ClientConfig {
  /** Maximum number of complete local recordings kept in the rolling archive. */
  recordingArchiveLimit: number;
}
