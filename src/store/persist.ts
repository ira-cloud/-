import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_SETTINGS, DEFAULT_SPHERES, emptyData, SEED, SEED2_SPHERES } from '../model/defaults';
import type { Sphere } from '../model/types';
import { DEFAULT_WHEEL } from '../model/wheel';
import type { AppData } from '../model/types';

const KEY = 'skr:data:v1';

/** Fills fields added in later versions so old saves keep loading. */
export function migrate(raw: unknown): AppData {
  const base = emptyData();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<AppData>;
  // spheres with tabs (before folders) → tabs become subfolders and their tasks move in
  type OldSphere = Partial<Sphere> & { id: string; tabs?: { id: string; name: string }[] };
  const old: OldSphere[] = Array.isArray(r.spheres) && r.spheres.length ? (r.spheres as OldSphere[]) : base.spheres;
  const tabOf = new Map<string, string>();
  let spheres: Sphere[] = old.flatMap((s) => {
    const me: Sphere = {
      id: s.id,
      name: s.name ?? 'Папка',
      emoji: s.emoji ?? '📁',
      color: s.color ?? '#8A8178',
      order: s.order ?? 99,
      wheel: s.wheel === undefined ? DEFAULT_SPHERES.find((d) => d.id === s.id)?.wheel ?? null : s.wheel,
      parentId: s.parentId ?? null,
    };
    const kids = (s.tabs ?? []).map((tb, i) => {
      tabOf.set(tb.id, tb.id);
      return { id: tb.id, name: tb.name, emoji: me.emoji, color: me.color, order: i, wheel: null, parentId: me.id };
    });
    return [me, ...kids];
  });
  const seed = typeof r.seed === 'number' ? r.seed : 1;
  if (seed < 2) spheres = [...spheres, ...SEED2_SPHERES.filter((x) => !spheres.some((s) => s.id === x.id))];

  return {
    version: 1,
    spheres,
    seed: Math.max(seed, SEED),
    goals: Array.isArray(r.goals) ? r.goals.map((g) => ({ ...g, start: g.start ?? null, measure: g.measure ?? null, photos: g.photos ?? [] })) : [],
    tasks: Array.isArray(r.tasks)
      ? r.tasks.map((t) => ({
          ...t,
          // a task that sat in a tab now sits in the subfolder made from it
          sphereId: (t as { tabId?: string }).tabId && tabOf.has((t as { tabId?: string }).tabId!) ? (t as { tabId?: string }).tabId! : t.sphereId,
          note: t.note ?? '',
          priority: t.priority ?? 'normal',
          kind: t.kind ?? 'task',
          phone: t.phone ?? null,
          message: t.message ?? '',
          channel: t.channel ?? 'sms',
          photos: t.photos ?? [],
          listId: t.listId ?? null,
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
