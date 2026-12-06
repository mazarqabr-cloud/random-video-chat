'use client';

import { SELECTABLE_LOCALES } from '@rvc/contracts';
import { useI18n } from '@/app/providers';

/** Native names, so a reader of that language recognises their own entry. */
const NATIVE_NAME: Record<string, string> = { en: 'English', fa: 'فارسی' };

const label = (code: string): string => {
  if (NATIVE_NAME[code]) return NATIVE_NAME[code];
  try { return new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code; } catch { return code; }
};

export function LanguageSelect() {
  const { t, locale, setPreference } = useI18n();
  return (
    <label htmlFor="language-select">
      {t('settings.language')}
      <select id="language-select" value={locale} onChange={(e) => setPreference(e.target.value)}>
        {SELECTABLE_LOCALES.map((code) => (
          <option key={code} value={code}>{label(code)}</option>
        ))}
      </select>
    </label>
  );
}
