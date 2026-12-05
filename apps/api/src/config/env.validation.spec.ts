import { loadConfig } from './env.validation';

const base = {
  DATABASE_URL: 'postgresql://chat:chat@127.0.0.1:5432/chat',
  JWT_SECRET: 'x'.repeat(32),
};

describe('loadConfig', () => {
  it('accepts a valid development configuration', () => {
    const cfg = loadConfig({ ...base, NODE_ENV: 'development' } as NodeJS.ProcessEnv);
    expect(cfg.port).toBe(3001);
    expect(cfg.corsOrigins).toContain('http://127.0.0.1:3000');
    expect(cfg.recordingArchiveLimit).toBe(10);
  });

  it('rejects a short JWT secret', () => {
    expect(() => loadConfig({ ...base, JWT_SECRET: 'short' } as NodeJS.ProcessEnv)).toThrow(/JWT_SECRET/);
  });

  it('rejects a non-postgres database url', () => {
    expect(() => loadConfig({ ...base, DATABASE_URL: 'mysql://x' } as NodeJS.ProcessEnv)).toThrow(/DATABASE_URL/);
  });

  it('rejects an out-of-range port', () => {
    expect(() => loadConfig({ ...base, PORT: '70000' } as NodeJS.ProcessEnv)).toThrow(/PORT/);
  });

  it('requires explicit production CORS origins', () => {
    expect(() => loadConfig({ ...base, NODE_ENV: 'production' } as NodeJS.ProcessEnv)).toThrow(/CORS_ORIGINS/);
  });

  it('rejects an origin that carries a path', () => {
    expect(() => loadConfig({ ...base, CORS_ORIGINS: 'https://a.example/app' } as NodeJS.ProcessEnv)).toThrow(/origin/);
  });

  it('requires S3 settings when the evidence driver is s3', () => {
    expect(() => loadConfig({ ...base, EVIDENCE_DRIVER: 's3' } as NodeJS.ProcessEnv)).toThrow(/S3_ENDPOINT/);
    expect(() => loadConfig({ ...base, EVIDENCE_DRIVER: 's3', S3_ENDPOINT: 'https://s.example', S3_BUCKET: 'b', S3_ACCESS_KEY_ID: 'id' } as NodeJS.ProcessEnv)).toThrow(/S3_SECRET_ACCESS_KEY/);
  });

  it('loads S3 settings with auto as the default region', () => {
    const cfg = loadConfig({
      ...base,
      EVIDENCE_DRIVER: 's3',
      S3_ENDPOINT: 'https://s.example',
      S3_BUCKET: 'b',
      S3_ACCESS_KEY_ID: 'id',
      S3_SECRET_ACCESS_KEY: 'secret',
    } as NodeJS.ProcessEnv);
    expect(cfg.s3).toEqual({ endpoint: 'https://s.example', region: 'auto', bucket: 'b', accessKeyId: 'id', secretAccessKey: 'secret' });
  });

  it('does not require S3 settings for the memory driver', () => {
    expect(loadConfig({ ...base } as NodeJS.ProcessEnv).s3).toBeNull();
  });
});
