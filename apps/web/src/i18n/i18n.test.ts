import { describe, expect, it } from 'vitest';
import { AUTOMATIC, directionOf, messagesFor, resolveActiveLocale, translate } from './index';

describe('locale resolution', () => {
  it('detects the device language when no manual choice exists', () => {
    expect(resolveActiveLocale(null, ['fa-IR', 'en'])).toBe('fa');
    expect(resolveActiveLocale(null, ['ky'])).toBe('ky');
  });

  it('falls back to English when detection fails or is unsupported', () => {
    expect(resolveActiveLocale(null, undefined)).toBe('en');
    expect(resolveActiveLocale(null, [])).toBe('en');
    expect(resolveActiveLocale(null, ['xx'])).toBe('en');
  });

  it('gives a manual choice priority over the device language', () => {
    expect(resolveActiveLocale('ky', ['fa-IR'])).toBe('ky');
    expect(resolveActiveLocale('en', ['fa-IR'])).toBe('en');
  });

  it('returns to automatic detection when the preference is cleared', () => {
    expect(resolveActiveLocale(AUTOMATIC, ['fa-IR'])).toBe('fa');
  });

  it('ignores an unsupported stored value', () => {
    expect(resolveActiveLocale('klingon', ['ky'])).toBe('ky');
  });
});

describe('messages', () => {
  it('translates Persian and Kyrgyz', () => {
    expect(translate(messagesFor('fa'), 'auth.signIn')).toBe('ورود');
    expect(translate(messagesFor('ky'), 'auth.signIn')).toBe('Кирүү');
  });

  it('falls back to English for a missing key or untranslated locale', () => {
    expect(translate(messagesFor('de'), 'auth.signIn')).toBe('Sign in');
    expect(translate(messagesFor('fa'), 'nonexistent.key')).toBe('nonexistent.key');
  });

  it('marks Persian as RTL and Kyrgyz as LTR', () => {
    expect(directionOf('fa')).toBe('rtl');
    expect(directionOf('ky')).toBe('ltr');
  });

  it('keeps every locale catalogue aligned with the English keys', () => {
    const keys = Object.keys(messagesFor('en')).sort();
    for (const locale of ['fa', 'ky'] as const) {
      expect(Object.keys(messagesFor(locale)).sort()).toEqual(keys);
    }
  });
});
