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
});
