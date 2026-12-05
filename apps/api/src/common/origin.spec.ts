import { isAllowedRequestOrigin, originOf } from './origin';

const allowed = ['https://app.example'];

describe('origin validation', () => {
  it('accepts the exact allowed origin', () => {
    expect(isAllowedRequestOrigin({ origin: 'https://app.example' }, allowed)).toBe(true);
  });

  it('rejects prefix-confusion domains', () => {
    expect(isAllowedRequestOrigin({ origin: 'https://app.example.evil.test' }, allowed)).toBe(false);
    expect(isAllowedRequestOrigin({ referer: 'https://app.example.evil.test/x' }, allowed)).toBe(false);
  });

  it('rejects unapproved subdomains and scheme or port changes', () => {
    expect(isAllowedRequestOrigin({ origin: 'https://evil.app.example' }, allowed)).toBe(false);
    expect(isAllowedRequestOrigin({ origin: 'http://app.example' }, allowed)).toBe(false);
    expect(isAllowedRequestOrigin({ origin: 'https://app.example:8443' }, allowed)).toBe(false);
  });

  it('uses referer only as a fallback and rejects missing or malformed values', () => {
    expect(isAllowedRequestOrigin({ referer: 'https://app.example/page' }, allowed)).toBe(true);
    expect(isAllowedRequestOrigin({}, allowed)).toBe(false);
    expect(isAllowedRequestOrigin({ origin: 'not a url' }, allowed)).toBe(false);
    expect(originOf('not a url')).toBeNull();
  });
});
