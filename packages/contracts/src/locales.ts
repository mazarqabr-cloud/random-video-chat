/**
 * Locale catalogue recovered from the legacy LOCALIZATION.md list.
 * Registering a locale here plus adding a message catalogue is the only step
 * required to extend language support; no core logic changes.
 */
export const DEFAULT_LOCALE = 'en';

export const SUPPORTED_LOCALES = [
  'af','sq','am','ar','hy','as','az','eu','be','bn','bs','bg','my','ca',
  'zh-HK','zh-CN','zh-TW','hr','cs','da','nl','nl-BE','en','en-AU','en-CA',
  'en-IN','en-GB','et','fil','fi','fr','fr-CA','gl','ka','de','el','gu','iw',
  'hi','hu','is','id','it','ja','kn','kk','km','ko','ky','fa',
] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

/**
 * Locales with a complete shipped translation catalogue.
 * This version ships English and Persian only (user decision, 2026-12-06).
 */
export const TRANSLATED_LOCALES: Locale[] = ['en', 'fa'];

/**
 * Locales offered in the language selector, in display order. Selection is
 * manual; device language is deliberately not consulted in this version.
 * Adding a language later: ship a catalogue and add the code here and to
 * TRANSLATED_LOCALES. Nothing else changes.
 */
export const SELECTABLE_LOCALES: Locale[] = ['en', 'fa'];

export const RTL_LOCALES: Locale[] = ['fa', 'ar', 'iw'];

const SUPPORTED_SET = new Set<string>(SUPPORTED_LOCALES);

export function isSupportedLocale(value: unknown): value is Locale {
  return typeof value === 'string' && SUPPORTED_SET.has(value);
}

export function directionOf(locale: string): 'rtl' | 'ltr' {
  const base = locale.split('-')[0];
  return RTL_LOCALES.some((rtl) => rtl === locale || rtl.split('-')[0] === base) ? 'rtl' : 'ltr';
}

/**
 * Resolve a device language list to a supported locale.
 * Exact match wins, then a region variant of the same base language,
 * then the base language itself. Falls back to English.
 *
 * Retained as extensibility infrastructure for a future automatic-detection
 * feature. It is intentionally NOT called by the application in this version:
 * the user decided that language selection is manual only for now.
 */
export function resolveLocale(candidates: readonly string[] | undefined | null): Locale {
  if (!candidates) return DEFAULT_LOCALE;
  for (const raw of candidates) {
    if (typeof raw !== 'string' || raw.trim() === '') continue;
    const tag = raw.trim();
    if (isSupportedLocale(tag)) return tag;
    const normalized = tag.replace('_', '-');
    if (isSupportedLocale(normalized)) return normalized;
    const base = normalized.split('-')[0].toLowerCase();
    if (isSupportedLocale(base)) return base;
    const variant = SUPPORTED_LOCALES.find((loc) => loc.toLowerCase().startsWith(`${base}-`));
    if (variant) return variant;
  }
  return DEFAULT_LOCALE;
}
