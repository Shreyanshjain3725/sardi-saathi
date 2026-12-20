import React, { createContext, useContext, useEffect, useState } from 'react';
import type {
  ConflictErrorPayload,
  HealthInfo,
  StateSnapshot,
  VehicleType,
} from '@sardi-saathi/shared';
import { THREAD_PALETTE } from '@sardi-saathi/shared';
import { Lang, STRINGS } from '../i18n/strings';
import { useLiveState } from '../hooks/useLiveState';
import { api } from '../api/client';

export interface VolunteerIdentity {
  name: string;
  groupCode: string;
  threadColor: string;
  threadName: string;
  vehicle: VehicleType;
}

interface AppContextValue {
  state: StateSnapshot | null;
  health: HealthInfo | null;
  loading: boolean;
  offline: boolean;
  refresh: () => Promise<void>;
  serverNowMs: number;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (typeof STRINGS)['en'];
  identity: VolunteerIdentity;
  setIdentity: (next: VolunteerIdentity) => void;
  conflict: ConflictErrorPayload | null;
  setConflict: (c: ConflictErrorPayload | null) => void;
  toast: string | null;
  showToast: (msg: string) => void;
}

const DEFAULT_ID: VolunteerIdentity = {
  name: 'Imran',
  groupCode: 'DELHI-NIGHT',
  threadColor: THREAD_PALETTE[0].color,
  threadName: THREAD_PALETTE[0].name,
  vehicle: 'auto',
};

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state, loading, offline, refresh, serverNowMs } = useLiveState(4000);
  const [health, setHealth] = useState<HealthInfo | null>(null);
  const [lang, setLangState] = useState<Lang>(() => {
    const saved = localStorage.getItem('ss_lang');
    return saved === 'hi' ? 'hi' : 'en';
  });

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    api.getHealth().then((res) => {
      if (res.ok) setHealth(res.data);
    }).catch(() => {});
  }, []);
  const [identity, setIdentityState] = useState<VolunteerIdentity>(() => {
    try {
      const saved = localStorage.getItem('ss_identity');
      return saved ? (JSON.parse(saved) as VolunteerIdentity) : DEFAULT_ID;
    } catch {
      return DEFAULT_ID;
    }
  });
  const [conflict, setConflict] = useState<ConflictErrorPayload | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const setLang = (l: Lang) => {
    setLangState(l);
    localStorage.setItem('ss_lang', l);
  };

  const setIdentity = (next: VolunteerIdentity) => {
    setIdentityState(next);
    localStorage.setItem('ss_identity', JSON.stringify(next));
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  return (
    <AppContext.Provider
      value={{
        state,
        health,
        loading,
        offline,
        refresh,
        serverNowMs,
        lang,
        setLang,
        t: STRINGS[lang],
        identity,
        setIdentity,
        conflict,
        setConflict,
        toast,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
