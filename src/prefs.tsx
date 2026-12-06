import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type Topic = 'events' | 'specials' | 'weekend';

export interface Prefs {
  area: string; // 'all' or one of the snapshot areas
  notify: boolean;
  topics: Topic[];
  askedPush: boolean; // we showed the soft prompt already
}

const KEY = 'lao.prefs.v1';
const DEFAULTS: Prefs = { area: 'all', notify: false, topics: ['events', 'specials', 'weekend'], askedPush: false };

interface PrefsCtx {
  prefs: Prefs;
  loaded: boolean;
  update: (p: Partial<Prefs>) => void;
}

const Ctx = createContext<PrefsCtx | null>(null);

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((v) => v && setPrefs({ ...DEFAULTS, ...(JSON.parse(v) as Partial<Prefs>) }))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  const update = useCallback((p: Partial<Prefs>) => {
    setPrefs((cur) => {
      const next = { ...cur, ...p };
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo(() => ({ prefs, loaded, update }), [prefs, loaded, update]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs() {
  const c = useContext(Ctx);
  if (!c) throw new Error('usePrefs outside PrefsProvider');
  return c;
}

/** Filter helper: does an item's city match the chosen area? */
export function inArea(area: string, city: string) {
  return area === 'all' || !city || city.toLowerCase() === area.toLowerCase();
}
