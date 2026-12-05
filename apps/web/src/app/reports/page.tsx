'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { ConversationSummary, ViolationCategory } from '@rvc/contracts';
import { api, ApiError } from '@/lib/api';
import { useI18n } from '../providers';
import { Nav } from '@/components/Nav';
import { RequireAuth } from '@/components/RequireAuth';

function Reports() {
  const { t } = useI18n();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [categories, setCategories] = useState<ViolationCategory[]>([]);
  const [conversationId, setConversationId] = useState('');
  const [categoryKey, setCategoryKey] = useState('');
  const [description, setDescription] = useState('');
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    api.recentConversations().then(setConversations).catch(() => undefined);
    api.categories().then(setCategories).catch(() => undefined);
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    try {
      // The server derives the reported user from the conversation. The encrypted
      // evidence upload uses the returned short-lived ticket once the local
      // recording has been located by conversation id and decrypted in memory.
      const { report } = await api.createReport({ conversationId, categoryKey, description: description || undefined });
      await api.completeEvidence(report.id);
      setMessage({ kind: 'ok', text: t('report.success') });
    } catch (err) {
      const code = err instanceof ApiError ? err.code : 'INTERNAL';
      setMessage({ kind: 'error', text: t(code === 'DUPLICATE_REPORT' ? 'report.duplicate' : `error.${code}`) });
    }
  }

  return (
    <main>
      <Nav />
      <h1>{t('report.title')}</h1>
      <form className="card" onSubmit={submit}>
        <label>{t('report.choose')}
          <select value={conversationId} onChange={(e) => setConversationId(e.target.value)} required>
            <option value="" />
            {conversations.map((c) => (
              <option key={c.id} value={c.id}>{new Date(c.startedAt).toLocaleString()} - {c.peer.username ?? c.peer.displayName ?? c.peer.id.slice(0, 8)}</option>
            ))}
          </select>
        </label>
        <label>{t('report.category')}
          <select value={categoryKey} onChange={(e) => setCategoryKey(e.target.value)} required>
            <option value="" />
            {categories.map((c) => <option key={c.key} value={c.key}>{t(`category.${c.key}`)}</option>)}
          </select>
        </label>
        <label>{t('report.details')}
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000} rows={4} />
        </label>
        <p className="muted">{t('report.evidenceNote')}</p>
        {message && <p className={message.kind === 'error' ? 'error' : undefined} role="status">{message.text}</p>}
        <button type="submit">{t('report.submit')}</button>
      </form>
    </main>
  );
}

export default function Page() { return <RequireAuth><Reports /></RequireAuth>; }
