'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { SelfUser } from '@rvc/contracts';
import { api, ApiError } from '@/lib/api';
import {
  DEFAULT_LOCALE, LANGUAGE_PREFERENCE_KEY, directionOf, messagesFor, resolveActiveLocale, translate, type Locale,
} from '@/i18n';

interface I18nValue {
  locale: Locale;
  /** Kept for callers that persist the choice; identical to `locale`. */
  preference: string;
  t: (key: string) => string;
  setPreference: (value: string) => void;
}

interface AuthValue {
  user: SelfUser | null;
  ready: boolean;
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (user: SelfUser | null) => void;
}

const I18nContext = createContext<I18nValue | null>(null);
const AuthContext = createContext<AuthValue | null>(null);

export const useI18n = (): I18nValue => {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n outside provider');
  return value;
};
export const useAuth = (): AuthValue => {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth outside provider');
  return value;
};

function readStored(): Locale {
  try { return resolveActiveLocale(localStorage.getItem(LANGUAGE_PREFERENCE_KEY)); } catch { return DEFAULT_LOCALE; }
}

export function Providers({ children }: { children: ReactNode }) {
  // English renders on the server and on first paint. Language is chosen
  // manually; the device language is not read in this version.
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);
  const [user, setUser] = useState<SelfUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => { setLocale(readStored()); }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = directionOf(locale);
  }, [locale]);

  const setPreference = useCallback((value: string) => {
    const next = resolveActiveLocale(value);
    setLocale(next);
    try { localStorage.setItem(LANGUAGE_PREFERENCE_KEY, next); }
    catch { /* storage unavailable: the choice lasts for this session only */ }
  }, []);

  const messages = useMemo(() => messagesFor(locale), [locale]);
  const i18n = useMemo<I18nValue>(
    () => ({ locale, preference: locale, t: (key) => translate(messages, key), setPreference }),
    [locale, messages, setPreference],
  );

  const refreshUser = useCallback(async () => {
    try { setUser(await api.me()); } catch (err) { if (err instanceof ApiError) setUser(null); }
  }, []);

  useEffect(() => {
    (async () => {
      const tokens = await api.refresh().catch(() => null);
      if (tokens) await refreshUser();
      setReady(true);
    })();
  }, [refreshUser]);

  const signOut = useCallback(async () => {
    await api.logout().catch(() => undefined);
    setUser(null);
  }, []);

  const auth = useMemo<AuthValue>(() => ({ user, ready, refreshUser, signOut, setUser }), [user, ready, refreshUser, signOut]);

  return (
    <I18nContext.Provider value={i18n}>
      <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
    </I18nContext.Provider>
  );
}
