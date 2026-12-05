/**
 * Fail fast on invalid configuration. Production must not silently fall back
 * to development defaults (legacy audit CFG-02 and CFG-04).
 */
export interface S3Config {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  host: string;
  port: number;
  appPublicUrl: string;
  corsOrigins: string[];
  databaseUrl: string;
  redisUrl: string | null;
  jwtSecret: string;
  accessTokenTtlSeconds: number;
  refreshTokenTtlDays: number;
  cookieSameSite: 'lax' | 'strict' | 'none';
  cookieDomain: string | null;
  google: { clientId: string; clientSecret: string; redirectUri: string } | null;
  livekit: { url: string; apiKey: string; apiSecret: string } | null;
  evidenceDriver: 'memory' | 's3';
  /** Present and fully validated whenever evidenceDriver is 's3'. */
  s3?: S3Config | null;
  aiProvider: string;
  recordingArchiveLimit: number;
}

function fail(message: string): never {
  throw new Error(`Invalid configuration: ${message}`);
}

function intInRange(raw: string | undefined, name: string, min: number, max: number, fallback?: number): number {
  if (raw === undefined || raw === '') {
    if (fallback === undefined) fail(`${name} is required`);
    return fallback;
  }
  if (!/^\d+$/.test(raw)) fail(`${name} must be an integer`);
  const value = Number(raw);
  if (value < min || value > max) fail(`${name} must be between ${min} and ${max}`);
  return value;
}

function parseOrigin(value: string, name: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return fail(`${name} contains an invalid URL: ${value}`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') fail(`${name} must use http or https`);
  if (url.pathname !== '/' && url.pathname !== '') fail(`${name} must be an origin without a path`);
  return url.origin;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnv = (env.NODE_ENV ?? 'development') as AppConfig['nodeEnv'];
  if (!['development', 'test', 'production'].includes(nodeEnv)) fail('NODE_ENV is invalid');
  const isProd = nodeEnv === 'production';

  const rawOrigins = (env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (isProd && rawOrigins.length === 0) fail('CORS_ORIGINS must be set explicitly in production');
  const corsOrigins = (rawOrigins.length > 0 ? rawOrigins : ['http://127.0.0.1:3000', 'http://localhost:3000'])
    .map((o) => parseOrigin(o, 'CORS_ORIGINS'));

  const databaseUrl = env.DATABASE_URL ?? '';
  if (!/^postgres(ql)?:\/\//.test(databaseUrl)) fail('DATABASE_URL must be a postgres connection string');

  const jwtSecret = env.JWT_SECRET ?? '';
  if (jwtSecret.length < 32) fail('JWT_SECRET must be at least 32 characters');

  const sameSite = (env.COOKIE_SAMESITE ?? 'lax').toLowerCase();
  if (!['lax', 'strict', 'none'].includes(sameSite)) fail('COOKIE_SAMESITE is invalid');
  if (sameSite === 'none' && !isProd && env.ALLOW_INSECURE_SAMESITE_NONE !== 'true') {
    fail('COOKIE_SAMESITE=none requires HTTPS; set ALLOW_INSECURE_SAMESITE_NONE=true only for testing');
  }

  const google = env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_REDIRECT_URI
    ? { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET, redirectUri: env.GOOGLE_REDIRECT_URI }
    : null;

  const livekit = env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET
    ? { url: env.LIVEKIT_URL, apiKey: env.LIVEKIT_API_KEY, apiSecret: env.LIVEKIT_API_SECRET }
    : null;

  const evidenceDriver = (env.EVIDENCE_DRIVER ?? 'memory') as AppConfig['evidenceDriver'];
  if (!['memory', 's3'].includes(evidenceDriver)) fail('EVIDENCE_DRIVER is invalid');
  if (isProd && evidenceDriver !== 's3') fail('EVIDENCE_DRIVER must be s3 in production');
  if (isProd && !livekit) fail('LiveKit configuration is required in production');

  let s3: S3Config | null = null;
  if (evidenceDriver === 's3') {
    const missing = ['S3_ENDPOINT', 'S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'].filter((key) => !env[key]);
    if (missing.length > 0) fail(`${missing.join(', ')} must be set when EVIDENCE_DRIVER=s3`);
    s3 = {
      endpoint: parseOrigin(env.S3_ENDPOINT as string, 'S3_ENDPOINT'),
      region: env.S3_REGION && env.S3_REGION !== '' ? env.S3_REGION : 'auto',
      bucket: env.S3_BUCKET as string,
      accessKeyId: env.S3_ACCESS_KEY_ID as string,
      secretAccessKey: env.S3_SECRET_ACCESS_KEY as string,
    };
  }

  return {
    nodeEnv,
    host: env.HOST ?? '127.0.0.1',
    port: intInRange(env.PORT, 'PORT', 1, 65535, 3001),
    appPublicUrl: parseOrigin(env.APP_PUBLIC_URL ?? corsOrigins[0], 'APP_PUBLIC_URL'),
    corsOrigins,
    databaseUrl,
    redisUrl: env.REDIS_URL && env.REDIS_URL !== '' ? env.REDIS_URL : null,
    jwtSecret,
    accessTokenTtlSeconds: intInRange(env.ACCESS_TOKEN_TTL_SECONDS, 'ACCESS_TOKEN_TTL_SECONDS', 60, 3600, 900),
    refreshTokenTtlDays: intInRange(env.REFRESH_TOKEN_TTL_DAYS, 'REFRESH_TOKEN_TTL_DAYS', 1, 365, 30),
    cookieSameSite: sameSite as AppConfig['cookieSameSite'],
    cookieDomain: env.COOKIE_DOMAIN && env.COOKIE_DOMAIN !== '' ? env.COOKIE_DOMAIN : null,
    google,
    livekit,
    evidenceDriver,
    s3,
    aiProvider: env.AI_PROVIDER ?? 'disabled',
    recordingArchiveLimit: intInRange(env.RECORDING_ARCHIVE_LIMIT, 'RECORDING_ARCHIVE_LIMIT', 1, 100, 10),
  };
}

export const APP_CONFIG = 'APP_CONFIG';
