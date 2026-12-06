'use client';

import type { ApiErrorBody, AuthTokens, ClientConfig, ConversationSummary, LocationValue, MatchFilters, MatchStatus, MediaGrant, ReportSummary, SelfUser, ViolationCategory, EvidenceUploadTicket } from '@rvc/contracts';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:3001';

export class ApiError extends Error {
  constructor(public readonly code: string, public readonly status: number) {
    super(code);
  }
}

/** Access token lives in memory only; the refresh token is an HttpOnly cookie. */
let accessToken: string | null = null;
export const setAccessToken = (token: string | null): void => { accessToken = token; };
export const getAccessToken = (): string | null => accessToken;

async function call<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const res = await fetch(`${BASE}/api/v1${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  if (res.status === 401 && retry && path !== '/auth/refresh') {
    const refreshed = await refresh().catch(() => null);
    if (refreshed) return call<T>(path, init, false);
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiError(body?.error?.code ?? 'INTERNAL', res.status);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

async function refresh(): Promise<AuthTokens | null> {
  const res = await fetch(`${BASE}/api/v1/auth/refresh`, { method: 'POST', credentials: 'include' });
  if (!res.ok) { setAccessToken(null); return null; }
  const tokens = (await res.json()) as AuthTokens;
  setAccessToken(tokens.accessToken);
  return tokens;
}

export const api = {
  refresh,
  googleUrl: () => `${BASE}/api/v1/auth/google`,
  /** Server-authoritative settings, including the recording archive limit (REC-002). */
  clientConfig: () => call<ClientConfig>('/config'),
  register: async (username: string, password: string) => {
    const tokens = await call<AuthTokens>('/auth/register', { method: 'POST', body: JSON.stringify({ username, password }) });
    setAccessToken(tokens.accessToken);
    return tokens;
  },
  login: async (username: string, password: string) => {
    const tokens = await call<AuthTokens>('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
    setAccessToken(tokens.accessToken);
    return tokens;
  },
  logout: async () => {
    await call<void>('/auth/logout', { method: 'POST' });
    setAccessToken(null);
  },
  me: () => call<SelfUser>('/users/me'),
  updateProfile: (patch: { username?: string; displayName?: string; preferredLanguage?: string | null }) =>
    call<SelfUser>('/users/me', { method: 'PATCH', body: JSON.stringify(patch) }),
  deleteAccount: () => call<void>('/users/me', { method: 'DELETE' }),
  getLocation: () => call<LocationValue | null>('/location/me'),
  setLocation: (value: { countryCode: string; regionCode?: string | null; cityName?: string | null; source: 'device' | 'manual' }) =>
    call<LocationValue>('/location/me', { method: 'PUT', body: JSON.stringify(value) }),
  joinQueue: (filters: MatchFilters) => call<MatchStatus>('/matchmaking/queue', { method: 'POST', body: JSON.stringify(filters) }),
  leaveQueue: () => call<void>('/matchmaking/queue', { method: 'DELETE' }),
  queueStatus: () => call<MatchStatus>('/matchmaking/status'),
  heartbeat: () => call<void>('/matchmaking/heartbeat', { method: 'POST' }),
  grant: (conversationId: string) => call<MediaGrant>(`/calls/${conversationId}/grant`, { method: 'POST' }),
  endCall: (conversationId: string) => call<void>(`/calls/${conversationId}/end`, { method: 'POST' }),
  recentConversations: () => call<ConversationSummary[]>('/recordings/conversations'),
  categories: () => call<ViolationCategory[]>('/reports/categories'),
  createReport: (input: { conversationId: string; categoryKey: string; description?: string }) =>
    call<{ report: ReportSummary; upload: EvidenceUploadTicket }>('/reports', { method: 'POST', body: JSON.stringify(input) }),
  completeEvidence: (reportId: string) => call<ReportSummary>(`/reports/${reportId}/evidence/complete`, { method: 'POST' }),
  myReports: () => call<ReportSummary[]>('/reports/mine'),
};
