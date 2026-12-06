import { describe, expect, it } from 'vitest';
import { SELECTABLE_LOCALES, directionOf, messagesFor, resolveActiveLocale, translate } from './index';

describe('locale resolution (manual selection only)', () => {
  it('defaults to English when nothing has been chosen', () => {
    expect(resolveActiveLocale(null)).toBe('en');
    expect(resolveActiveLocale(undefined)).toBe('en');
    expect(resolveActiveLocale('')).toBe('en');
  });

  it('honours a stored manual choice', () => {
    expect(resolveActiveLocale('fa')).toBe('fa');
    expect(resolveActiveLocale('en')).toBe('en');
  });

  it('falls back to English for an unknown or unshipped locale', () => {
    expect(resolveActiveLocale('klingon')).toBe('en');
    expect(resolveActiveLocale('de')).toBe('en');
    expect(resolveActiveLocale('ky')).toBe('en');
  });

  it('offers exactly English and Persian in the selector', () => {
    expect([...SELECTABLE_LOCALES]).toEqual(['en', 'fa']);
  });
});

describe('messages', () => {
  it('translates Persian', () => {
    expect(translate(messagesFor('fa'), 'auth.signIn')).toBe('ورود');
  });

  it('falls back to English for a missing key or unshipped locale', () => {
    expect(translate(messagesFor('de'), 'auth.signIn')).toBe('Sign in');
    expect(translate(messagesFor('fa'), 'nonexistent.key')).toBe('nonexistent.key');
  });

  it('marks Persian as RTL and English as LTR', () => {
    expect(directionOf('fa')).toBe('rtl');
    expect(directionOf('en')).toBe('ltr');
  });

  it('keeps every shipped catalogue aligned with the English keys', () => {
    const keys = Object.keys(messagesFor('en')).sort();
    for (const locale of SELECTABLE_LOCALES) {
      expect(Object.keys(messagesFor(locale)).sort()).toEqual(keys);
    }
  });

  it('translates every passphrase-form key in both languages', () => {
    const keys = [
      'call.passphrase.title', 'call.passphrase.explain', 'call.passphrase.label',
      'call.passphrase.hint', 'call.passphrase.tooShort', 'call.passphrase.submit',
      'call.passphrase.skip', 'call.passphrase.failed',
    ];
    for (const locale of ['en', 'fa'] as const) {
      const messages = messagesFor(locale);
      for (const key of keys) {
        expect(translate(messages, key)).not.toBe(key);
      }
    }
    // Persian must differ from English: a copied English string is not a translation.
    for (const key of keys) {
      expect(translate(messagesFor('fa'), key)).not.toBe(translate(messagesFor('en'), key));
    }
  });
});
