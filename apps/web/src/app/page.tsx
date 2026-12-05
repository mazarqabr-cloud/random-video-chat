'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { api, ApiError } from '@/lib/api';
import { useAuth, useI18n } from './providers';
import { LanguageSelect } from '@/components/LanguageSelect';

export default function Landing() {
  const { t } = useI18n();
  const { user, ready, refreshUser } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (ready && user) router.replace('/lobby');
  }, [ready, user, router]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'signup') await api.register(username, password);
      else await api.login(username, password);
      await refreshUser();
    } catch (err) {
      setError(err instanceof ApiError ? err.code : 'INTERNAL');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main>
      <h1>{t('app.name')}</h1>
      <p className="muted">{t('app.tagline')}</p>
      <form className="card" onSubmit={submit}>
        <label>{t('auth.username')}
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required minLength={3} maxLength={32} />
        </label>
        <label>{t('auth.password')}
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={mode === 'signup' ? 10 : 1} />
        </label>
        {error && <p className="error" role="alert">{t(`error.${error}`)}</p>}
        <div className="row">
          <button type="submit" disabled={busy}>{mode === 'signup' ? t('auth.signUp') : t('auth.signIn')}</button>
          <a href={api.googleUrl()}><button type="button" className="secondary">{t('auth.google')}</button></a>
        </div>
        <p className="muted">
          {mode === 'signup' ? t('auth.haveAccount') : t('auth.needAccount')}{' '}
          <a href="#" onClick={(e) => { e.preventDefault(); setMode(mode === 'signup' ? 'signin' : 'signup'); }}>
            {mode === 'signup' ? t('auth.signIn') : t('auth.signUp')}
          </a>
        </p>
      </form>
      <div className="card"><LanguageSelect /></div>
    </main>
  );
}
