import { DEFAULT_LOCALE, Locale, TRANSLATED_LOCALES, directionOf, isSupportedLocale, resolveLocale } from '@rvc/contracts';
import en from './messages/en.json';
import fa from './messages/fa.json';
import ky from './messages/ky.json';

export type Messages = Record<string, string>;

/** Adding a language: add a catalogue here and register the locale in contracts. */
export const CATALOGUES: Partial<Record<Locale, Messages>> = { en, fa, ky };

export const LANGUAGE_PREFERENCE_KEY = 'rvc.locale';
export const AUTOMATIC = 'auto';

export function messagesFor(locale: Locale): Messages {
  // English is the fallback for any missing key or untranslated locale.
  return { ...(CATALOGUES.en as Messages), ...(CATALOGUES[locale] ?? {}) };
}

export function translate(messages: Messages, key: string): string {
  return messages[key] ?? (CATALOGUES.en as Messages)[key] ?? key;
}

/**
 * A stored manual choice always wins over device detection. 'auto' or an
 * unreadable store returns to detection; anything unsupported becomes English.
 */
export function resolveActiveLocale(stored: string | null, deviceLanguages: readonly string[] | undefined): Locale {
  if (stored && stored !== AUTOMATIC && isSupportedLocale(stored)) return stored;
  return resolveLocale(deviceLanguages);
}

export { DEFAULT_LOCALE, TRANSLATED_LOCALES, directionOf, isSupportedLocale, resolveLocale };
export type { Locale };
