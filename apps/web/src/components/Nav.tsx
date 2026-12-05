'use client';

import Link from 'next/link';
import { useAuth, useI18n } from '@/app/providers';

export function Nav() {
  const { t } = useI18n();
  const { user, signOut } = useAuth();
  return (
    <nav className="nav">
      <strong>{t('app.name')}</strong>
      {user && (
        <div className="row">
          <Link href="/lobby">{t('nav.lobby')}</Link>
          <Link href="/reports">{t('nav.reports')}</Link>
          <Link href="/settings">{t('nav.settings')}</Link>
          {user.role === 'admin' && <Link href="/admin">Admin</Link>}
          <button className="secondary" onClick={() => void signOut()}>{t('nav.signOut')}</button>
        </div>
      )}
    </nav>
  );
}
