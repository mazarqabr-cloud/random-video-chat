'use client';

import { SUPPORTED_LOCALES } from '@rvc/contracts';
import { AUTOMATIC, CATALOGUES } from '@/i18n';
import { useI18n } from '@/app/providers';

const display = (code: string): string => {
  try { return new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code; } catch { return code; }
};

export function LanguageSelect() {
  const { t, preference, setPreference } = useI18n();
  return (
    <label>
      {t('settings.language')}
      <select value={preference} onChange={(e) => setPreference(e.target.value)}>
        <option value={AUTOMATIC}>{t('settings.languageAuto')}</option>
        {SUPPORTED_LOCALES.map((code) => (
          <option key={code} value={code}>
            {display(code)} ({code}){CATALOGUES[code] ? '' : ' - English UI'}
          </option>
        ))}
      </select>
    </label>
  );
}
