'use client';

import { useCallback, useEffect, useState } from 'react';
import { getAccessToken } from '@/lib/api';
import { useAuth } from '../providers';
import { Nav } from '@/components/Nav';
import { RequireAuth } from '@/components/RequireAuth';

const BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:3001';
interface AdminReport { id: string; category_key: string; state: string; created_at: string; description: string | null }

async function admin<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}/api/v1/admin${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${getAccessToken() ?? ''}` },
  });
  if (!res.ok) throw new Error(String(res.status));
  return (await res.json()) as T;
}

/** Admin copy stays English until the admin UI catalogue is translated; this is a tracked gap. */
function Admin() {
  const { user } = useAuth();
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    admin<AdminReport[]>('/reports?state=under_review').then(setReports).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function decide(id: string, action: 'confirm' | 'reject') {
    if (action === 'confirm' && !window.confirm('Confirm this violation? A suspension or ban is applied immediately.')) return;
    await admin(`/reports/${id}/decide`, { method: 'POST', body: JSON.stringify({ action }) }).catch((e) => setError(e.message));
    load();
  }

  if (user?.role !== 'admin') return <main><Nav /><p className="error">403</p></main>;
  return (
    <main>
      <Nav />
      <h1>Reports awaiting review</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {reports.map((r) => (
        <div className="card" key={r.id}>
          <strong>{r.category_key}</strong> <span className="muted">{new Date(r.created_at).toLocaleString()}</span>
          <p>{r.description}</p>
          <div className="row">
            <button onClick={() => void decide(r.id, 'confirm')}>Confirm violation</button>
            <button className="secondary" onClick={() => void decide(r.id, 'reject')}>Reject</button>
          </div>
        </div>
      ))}
      {reports.length === 0 && <p className="muted">No reports awaiting review.</p>}
    </main>
  );
}

export default function Page() { return <RequireAuth><Admin /></RequireAuth>; }
