'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { countryOptions } from '@/lib/location';
import { useI18n } from '../providers';
import { Nav } from '@/components/Nav';
import { RequireAuth } from '@/components/RequireAuth';

function Lobby() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const countries = useMemo(() => countryOptions(locale), [locale]);
  const [country, setCountry] = useState('');
  const [region, setRegion] = useState('');
  const [city, setCity] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    api.getLocation().then((loc) => {
      if (loc) { setCountry(loc.countryCode); setRegion(loc.regionCode ?? ''); setCity(loc.cityName ?? ''); }
    }).catch(() => undefined);
  }, []);

  const stopPolling = useCallback(() => { if (timer.current) clearInterval(timer.current); timer.current = null; }, []);
  useEffect(() => stopPolling, [stopPolling]);

  const poll = useCallback(() => {
    timer.current = setInterval(async () => {
      try {
        await api.heartbeat();
        const status = await api.queueStatus();
        if (status.state === 'matched' && status.conversationId) {
          stopPolling();
          router.push(`/call/${status.conversationId}`);
        }
      } catch { /* transient; next tick retries */ }
    }, 2000);
  }, [router, stopPolling]);

  async function start() {
    setError(null);
    try {
      const status = await api.joinQueue({ countryCode: country, regionCode: region || null, cityName: city || null });
      if (status.state === 'matched' && status.conversationId) router.push(`/call/${status.conversationId}`);
      else { setSearching(true); poll(); }
    } catch (err) {
      setError(err instanceof ApiError ? err.code : 'INTERNAL');
    }
  }

  async function cancel() {
    stopPolling();
    setSearching(false);
    await api.leaveQueue().catch(() => undefined);
  }

  return (
    <main>
      <Nav />
      <h1>{t('lobby.title')}</h1>
      <div className="card">
        <label>{t('location.country')} *
          <select value={country} onChange={(e) => { setCountry(e.target.value); setRegion(''); setCity(''); }} disabled={searching} required>
            <option value="" />
            {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </label>
        <label>{t('location.region')}
          <input value={region} onChange={(e) => { setRegion(e.target.value); if (!e.target.value) setCity(''); }} disabled={searching || !country} maxLength={16} />
        </label>
        <label>{t('location.city')}
          <input value={city} onChange={(e) => setCity(e.target.value)} disabled={searching || !region} maxLength={96} />
        </label>
        <p className="muted">{t('lobby.filtersNote')}</p>
        {error && <p className="error" role="alert">{t(`error.${error}`)}</p>}
        {searching ? (
          <div className="row"><span>{t('lobby.searching')}</span><button className="secondary" onClick={() => void cancel()}>{t('lobby.cancel')}</button></div>
        ) : (
          <button onClick={() => void start()} disabled={!country}>{t('lobby.start')}</button>
        )}
      </div>
    </main>
  );
}

export default function Page() { return <RequireAuth><Lobby /></RequireAuth>; }
