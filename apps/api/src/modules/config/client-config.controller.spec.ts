import { loadConfig } from '../../config/env.validation';
import { ClientConfigController } from './client-config.controller';

const base = {
  DATABASE_URL: 'postgresql://chat:chat@127.0.0.1:5432/chat',
  JWT_SECRET: 'x'.repeat(32),
};

const controllerFor = (env: Record<string, string>) =>
  new ClientConfigController(loadConfig({ ...base, ...env } as NodeJS.ProcessEnv));

describe('ClientConfigController', () => {
  it('exposes the default archive limit when the variable is unset', () => {
    expect(controllerFor({}).clientConfig()).toEqual({ recordingArchiveLimit: 10 });
  });

  it('exposes the configured archive limit, not the default', () => {
    expect(controllerFor({ RECORDING_ARCHIVE_LIMIT: '3' }).clientConfig()).toEqual({ recordingArchiveLimit: 3 });
  });

  it('accepts the documented boundaries', () => {
    expect(controllerFor({ RECORDING_ARCHIVE_LIMIT: '1' }).clientConfig().recordingArchiveLimit).toBe(1);
    expect(controllerFor({ RECORDING_ARCHIVE_LIMIT: '100' }).clientConfig().recordingArchiveLimit).toBe(100);
  });

  it('fails fast outside the documented range instead of serving a bad limit', () => {
    expect(() => controllerFor({ RECORDING_ARCHIVE_LIMIT: '0' })).toThrow(/RECORDING_ARCHIVE_LIMIT/);
    expect(() => controllerFor({ RECORDING_ARCHIVE_LIMIT: '101' })).toThrow(/RECORDING_ARCHIVE_LIMIT/);
    expect(() => controllerFor({ RECORDING_ARCHIVE_LIMIT: 'ten' })).toThrow(/RECORDING_ARCHIVE_LIMIT/);
  });
});
