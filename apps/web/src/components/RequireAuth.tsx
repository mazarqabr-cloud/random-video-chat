'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuth, useI18n } from '@/app/providers';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  useEffect(() => {
    if (ready && !user) router.replace('/');
  }, [ready, user, router]);
  if (!ready || !user) return <p className="muted">{t('common.loading')}</p>;
  return <>{children}</>;
}
