'use client';

import { useState, type FormEvent } from 'react';
import { useI18n } from '@/app/providers';

export const MIN_PASSPHRASE_LENGTH = 8;

/**
 * In-page replacement for the old untranslated window.prompt (I18N-002).
 *
 * Security (SEC-WEB-001): the passphrase exists only in this component's state
 * and in the argument handed to the caller. It is never written to
 * sessionStorage, localStorage, IndexedDB, a cookie, the URL or a log, and the
 * field is cleared as soon as the value is handed over.
 */
export function PassphraseForm({ onSubmit, onSkip }: { onSubmit: (passphrase: string) => void; onSkip: () => void }) {
  const { t } = useI18n();
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const tooShort = value.length > 0 && value.length < MIN_PASSPHRASE_LENGTH;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (value.length < MIN_PASSPHRASE_LENGTH) return;
    const passphrase = value;
    setValue('');
    onSubmit(passphrase);
  }

  return (
    <form className="card" onSubmit={submit} aria-labelledby="passphrase-title">
      <h2 id="passphrase-title">{t('call.passphrase.title')}</h2>
      <p className="muted">{t('call.passphrase.explain')}</p>
      <label htmlFor="recording-passphrase">
        {t('call.passphrase.label')}
        <input
          id="recording-passphrase"
          name="recording-passphrase"
          type="password"
          autoComplete="new-password"
          spellCheck={false}
          dir="ltr"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-describedby="recording-passphrase-hint"
          aria-invalid={tooShort || undefined}
        />
      </label>
      <p id="recording-passphrase-hint" className="muted">{t('call.passphrase.hint')}</p>
      {(tooShort || (touched && value.length === 0)) && (
        <p className="error" role="alert">{t('call.passphrase.tooShort')}</p>
      )}
      <div className="row">
        <button type="submit" disabled={value.length < MIN_PASSPHRASE_LENGTH}>{t('call.passphrase.submit')}</button>
        <button type="button" className="secondary" onClick={() => { setValue(''); onSkip(); }}>
          {t('call.passphrase.skip')}
        </button>
      </div>
    </form>
  );
}
