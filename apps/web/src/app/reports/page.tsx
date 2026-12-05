'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { ConversationSummary, ViolationCategory } from '@rvc/contracts';
import { api, ApiError } from '@/lib/api';
import { IndexedDbStore } from '@/lib/recording/recorder';
import { tryHoldAsEvidence } from '@/lib/recording/evidence-hold';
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
  const [evidenceWarning, setEvidenceWarning] = useState<string | null>(null);

  useEffect(() => {
    api.recentConversations().then(setConversations).catch(() => undefined);
    api.categories().then(setCategories).catch(() => undefined);
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    setEvidenceWarning(null);
    try {
      // The server derives the reported user from the conversation.
      const { report } = await api.createReport({ conversationId, categoryKey, description: description || undefined });
      // Protect the local recording from rolling deletion (EVD-HOLD-001).
      // Reporting already succeeded, so warn separately instead of showing a
      // generic submission failure that could encourage a duplicate retry.
      const hold = await tryHoldAsEvidence(new IndexedDbStore(), conversationId);
      if (hold.status !== 'held') setEvidenceWarning(t(`report.evidenceHold.${hold.status}`));
      // KNOWN GAP (EVD-002): the encrypted evidence is not uploaded yet. The
      // upload format depends on undecided legacy decision D-D (evidence
      // encryption and moderator-access protocol). Do not add an upload here
      // until the user decides D-D.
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
        {evidenceWarning && <p className="error" role="alert">{evidenceWarning}</p>}
        <button type="submit">{t('report.submit')}</button>
      </form>
    </main>
  );
}

export default function Page() { return <RequireAuth><Reports /></RequireAuth>; }
