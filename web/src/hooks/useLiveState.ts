import { useCallback, useEffect, useRef, useState } from 'react';
import type { StateSnapshot } from '@sardi-saathi/shared';
import { api } from '../api/client';

/**
 * Polls GET /api/state every 4 seconds and tracks clock skew against serverTime
 * so hold countdowns stay accurate even if a phone's clock is off.
 */
export function useLiveState(intervalMs = 4000) {
  const [state, setState] = useState<StateSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [tickNowMs, setTickNowMs] = useState(() => Date.now());
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const res = await api.getState();
      if (!mounted.current) return;
      if (res.ok && res.data?.serverTime) {
        setState(res.data);
        setOffline(false);
        setClockOffsetMs(Date.parse(res.data.serverTime) - Date.now());
      } else {
        setOffline(true);
      }
    } catch {
      if (mounted.current) setOffline(true);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    refresh();
    const poll = window.setInterval(refresh, intervalMs);
    const tick = window.setInterval(() => setTickNowMs(Date.now()), 1000);
    const onOnline = () => refresh();
    const onOffline = () => setOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      mounted.current = false;
      window.clearInterval(poll);
      window.clearInterval(tick);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [intervalMs, refresh]);

  return {
    state,
    loading,
    offline,
    refresh,
    serverNowMs: tickNowMs + clockOffsetMs,
  };
}
