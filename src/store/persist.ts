import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_SETTINGS, DEFAULT_SPHERES, emptyData } from '../model/defaults';
import { DEFAULT_WHEEL } from '../model/wheel';
import type { AppData } from '../model/types';

const KEY = 'skr:data:v1';

/** Fills fields added in later versions so old saves keep loading. */
export function migrate(raw: unknown): AppData {
  const base = emptyData();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<AppData>;
  return {
    version: 1,
    spheres:
      Array.isArray(r.spheres) && r.spheres.length
        ? r.spheres.map((s) => ({ ...s, wheel: s.wheel === undefined ? DEFAULT_SPHERES.find((d) => d.id === s.id)?.wheel ?? null : s.wheel, tabs: s.tabs ?? [] }))
        : base.spheres,
    goals: Array.isArray(r.goals) ? r.goals.map((g) => ({ ...g, start: g.start ?? null, measure: g.measure ?? null, photos: g.photos ?? [] })) : [],
    tasks: Array.isArray(r.tasks)
      ? r.tasks.map((t) => ({
          ...t,
          note: t.note ?? '',
          priority: t.priority ?? 'normal',
          kind: t.kind ?? 'task',
          phone: t.phone ?? null,
          message: t.message ?? '',
          channel: t.channel ?? 'sms',
          tabId: t.tabId ?? null,
          photos: t.photos ?? [],
          warn: t.warn ?? null,
          moved: t.moved ?? 0,
          times: t.times ?? [],
          doneLog: t.doneLog ?? [],
        }))
      : [],
    settings: { ...DEFAULT_SETTINGS, ...(r.settings ?? {}) },
    wheel: { ...DEFAULT_WHEEL, ...(r.wheel ?? {}) },
    wheelHistory: Array.isArray(r.wheelHistory) ? r.wheelHistory : [],
    reminderKeys: Array.isArray(r.reminderKeys) ? r.reminderKeys : [],
  };
}

export async function load(): Promise<AppData> {
  try {
    const s = await AsyncStorage.getItem(KEY);
    return migrate(s ? JSON.parse(s) : null);
  } catch {
    return emptyData();
  }
}

export async function save(d: AppData): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(d));
}
