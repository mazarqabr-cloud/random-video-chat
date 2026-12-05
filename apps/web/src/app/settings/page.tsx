'use client';

import { useState } from 'react';
import { api } from '@/lib/api';
import { useAuth, useI18n } from '../providers';
import { Nav } from '@/components/Nav';
import { RequireAuth } from '@/components/RequireAuth';
import { LanguageSelect } from '@/components/LanguageSelect';

function Settings() {
  const { t, preference } = useI18n();
  const { signOut } = useAuth();
  const [confirming, setConfirming] = useState(false);

  async function remember(value: string) {
    await api.updateProfile({ preferredLanguage: value === 'auto' ? null : value }).catch(() => undefined);
  }

  async function deleteAccount() {
    await api.deleteAccount();
    await signOut();
  }

  return (
    <main>
      <Nav />
      <h1>{t('nav.settings')}</h1>
      <div className="card" onChange={() => void remember(preference)}>
        <LanguageSelect />
      </div>
      <div className="card">
        <h2>{t('settings.backup')}</h2>
        <p>{t('settings.backupExplain')}</p>
        <p className="error">{t('settings.backupWarning')}</p>
      </div>
      <div className="card">
        <h2>{t('settings.deleteAccount')}</h2>
        <p className="muted">{t('settings.deleteExplain')}</p>
        {confirming ? (
          <div className="row">
            <button className="danger" onClick={() => void deleteAccount()}>{t('settings.deleteAccount')}</button>
            <button className="secondary" onClick={() => setConfirming(false)}>{t('common.cancel')}</button>
          </div>
        ) : (
          <button className="danger" onClick={() => setConfirming(true)}>{t('settings.deleteAccount')}</button>
        )}
      </div>
    </main>
  );
}

export default function Page() { return <RequireAuth><Settings /></RequireAuth>; }
