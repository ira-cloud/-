import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { AppData } from '../model/types';
import { emptyData } from '../model/defaults';
import { toISO } from '../engine/dates';
import { load, save } from './persist';
import { syncNotifications } from '../services/notifications';
import { syncWidget, takeWidgetMarks } from '../services/widget';
import { applyWidgetMarks } from './actions';

interface StoreValue {
  data: AppData;
  ready: boolean;
  today: string;
  /** Apply a pure transition from ./actions; persists, reschedules reminders and refreshes the widget. */
  update: (fn: (d: AppData) => AppData) => void;
  /** Re-run reminders and widget, e.g. after permission is granted. */
  resync: () => void;
}

const Ctx = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(emptyData);
  const [ready, setReady] = useState(false);
  const [today, setToday] = useState(() => toISO(new Date()));
  const dataRef = useRef(data);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sideEffects = useCallback((d: AppData) => {
    if (timer.current) clearTimeout(timer.current);
    // small debounce: ticking several tasks in a row reschedules once
    timer.current = setTimeout(() => {
      syncWidget(d);
      syncNotifications(d);
    }, 400);
  }, []);

  useEffect(() => {
    load().then((loaded) => {
      const d = applyWidgetMarks(loaded, takeWidgetMarks());
      if (d !== loaded) save(d).catch(() => {});
      dataRef.current = d;
      setData(d);
      setReady(true);
      sideEffects(d);
    });
  }, [sideEffects]);

  // Coming back to the app: new day, fresh 7-day reminder plan, fresh widget
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      setToday(toISO(new Date()));
      // checkmarks made in the widget while the app was in the background
      const marked = applyWidgetMarks(dataRef.current, takeWidgetMarks());
      if (marked !== dataRef.current) {
        dataRef.current = marked;
        setData(marked);
        save(marked).catch(() => {});
      }
      sideEffects(dataRef.current);
    });
    return () => sub.remove();
  }, [sideEffects]);

  const update = useCallback(
    (fn: (d: AppData) => AppData) => {
      const next = fn(dataRef.current);
      if (next === dataRef.current) return;
      dataRef.current = next;
      setData(next);
      save(next).catch((e) => console.warn('save failed', e));
      sideEffects(next);
    },
    [sideEffects],
  );

  const resync = useCallback(() => sideEffects(dataRef.current), [sideEffects]);

  return <Ctx.Provider value={{ data, ready, today, update, resync }}>{children}</Ctx.Provider>;
}

export function useStore(): StoreValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}
