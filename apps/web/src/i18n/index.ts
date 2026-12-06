import {
  DEFAULT_LOCALE, Locale, SELECTABLE_LOCALES, TRANSLATED_LOCALES, directionOf, isSupportedLocale,
} from '@rvc/contracts';
import en from './messages/en.json';
import fa from './messages/fa.json';

export type Messages = Record<string, string>;

/**
 * Shipped catalogues. Adding a language: add the JSON file, import it here and
 * register the code in SELECTABLE_LOCALES and TRANSLATED_LOCALES in contracts.
 * No other change is needed anywhere in the app.
 */
export const CATALOGUES: Partial<Record<Locale, Messages>> = { en, fa };

export const LANGUAGE_PREFERENCE_KEY = 'rvc.locale';

export function messagesFor(locale: Locale): Messages {
  // English is the fallback for any missing key or unshipped locale.
  return { ...(CATALOGUES.en as Messages), ...(CATALOGUES[locale] ?? {}) };
}

export function translate(messages: Messages, key: string): string {
  return messages[key] ?? (CATALOGUES.en as Messages)[key] ?? key;
}

/**
 * Manual selection only. The device language is deliberately not consulted in
 * this version: English is the default until the user chooses a language. A
 * stored value that is not a shipped catalogue falls back to English.
 */
export function resolveActiveLocale(stored: string | null | undefined): Locale {
  if (stored && isSupportedLocale(stored) && CATALOGUES[stored]) return stored;
  return DEFAULT_LOCALE;
}

export { DEFAULT_LOCALE, SELECTABLE_LOCALES, TRANSLATED_LOCALES, directionOf, isSupportedLocale };
export type { Locale };
