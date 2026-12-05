'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '../../providers';

/** The API set the refresh cookie before redirecting here; exchange it for an in-memory access token. */
export default function GoogleCallback() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  useEffect(() => {
    (async () => {
      const tokens = await api.refresh().catch(() => null);
      if (tokens) await refreshUser();
      router.replace(tokens ? '/lobby' : '/');
    })();
  }, [refreshUser, router]);
  return <main><p className="muted">…</p></main>;
}
