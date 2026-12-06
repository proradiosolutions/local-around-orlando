import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { FEED_URL } from './config';
import type { Business, Event, Snapshot, Special } from './types';

const CACHE_KEY = 'lao.snapshot.v1';
const ETAG_KEY = 'lao.snapshot.etag';
const STALE_MS = 5 * 60 * 1000;

type Status = 'loading' | 'ready' | 'error';

interface DataCtx {
  snap: Snapshot | null;
  status: Status;
  error: string;
  refreshing: boolean;
  refresh: () => Promise<void>;
  business: (id: string) => Business | undefined;
  event: (id: string) => Event | undefined;
  special: (id: string) => Special | undefined;
}

const Ctx = createContext<DataCtx | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const lastFetch = useRef(0);
  const etag = useRef<string | null>(null);
  const hasData = useRef(false);

  const load = useCallback(async (manual: boolean) => {
    if (!FEED_URL || FEED_URL.includes('YOUR-SUBDOMAIN')) {
      setError('The app is not connected to the directory feed yet (set "feedUrl" in app.json).');
      setStatus(hasData.current ? 'ready' : 'error');
      return;
    }
    if (manual) setRefreshing(true);
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 15000);
      const res = await fetch(FEED_URL + '/v1/snapshot', {
        headers: etag.current && hasData.current ? { 'If-None-Match': etag.current } : {},
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      lastFetch.current = Date.now();
      if (res.status === 304) {
        setStatus('ready');
        setError('');
        return;
      }
      if (!res.ok) throw new Error(res.status === 503 ? 'The directory is updating. Pull down to try again in a minute.' : `Feed error ${res.status}`);
      const text = await res.text();
      const next = JSON.parse(text) as Snapshot;
      setSnap(next);
      hasData.current = true;
      setStatus('ready');
      setError('');
      const tag = res.headers.get('ETag');
      etag.current = tag;
      await AsyncStorage.multiSet([
        [CACHE_KEY, text],
        [ETAG_KEY, tag ?? ''],
      ]);
    } catch (e) {
      const msg = e instanceof Error && e.name !== 'AbortError' ? e.message : 'No connection. Showing the last saved guide.';
      setError(hasData.current ? 'Offline — showing the last saved guide.' : msg);
      setStatus(hasData.current ? 'ready' : 'error');
    } finally {
      setRefreshing(false);
    }
  }, []);

  // 1) show the cached guide instantly, 2) fetch fresh data
  useEffect(() => {
    (async () => {
      try {
        const [[, cached], [, tag]] = await AsyncStorage.multiGet([CACHE_KEY, ETAG_KEY]);
        if (cached) {
          setSnap(JSON.parse(cached) as Snapshot);
          hasData.current = true;
          etag.current = tag || null;
          setStatus('ready');
        }
      } catch {
        /* ignore a corrupt cache */
      }
      load(false);
    })();
  }, [load]);

  // refresh when the app comes back to the foreground
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && Date.now() - lastFetch.current > STALE_MS) load(false);
    });
    return () => sub.remove();
  }, [load]);

  const value = useMemo<DataCtx>(() => {
    const b = new Map(snap?.businesses.map((x) => [x.id, x]));
    const e = new Map(snap?.events.map((x) => [x.id, x]));
    const s = new Map(snap?.specials.map((x) => [x.id, x]));
    return {
      snap,
      status,
      error,
      refreshing,
      refresh: () => load(true),
      business: (id) => b.get(id),
      event: (id) => e.get(id),
      special: (id) => s.get(id),
    };
  }, [snap, status, error, refreshing, load]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useData outside DataProvider');
  return c;
}
