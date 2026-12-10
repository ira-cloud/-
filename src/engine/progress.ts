import type { AppData, Goal, ISODate, WheelKey } from '../model/types';
import { BLOCKS, WHEEL } from '../model/wheel';
import { agenda } from './agenda';
import { addDays, daysBetween } from './dates';
import { wheelOf } from './tree';

export type PathStatus = 'done' | 'ok' | 'behind' | 'late' | 'none';

export interface GoalPath {
  start: ISODate;
  end: ISODate | null;
  /** 0–100, where the goal is now. */
  pct: number;
  /** 0–100, where it should be today by a straight line from start to deadline. Null without a deadline. */
  plan: number | null;
  status: PathStatus;
  statusLabel: string;
  /** Fact over time for the chart: day and percent. Starts at (start, 0). */
  fact: { date: ISODate; pct: number }[];
  /** At the current pace. Null while nothing moved yet. */
  forecast: ISODate | null;
  /** "Точка А" and "Точка Б" captions: numbers with unit, or step counts. */
  aLabel: string;
  bLabel: string;
  nowLabel: string;
  /** Steps along the track, in date order: position 0–100 and whether done. */
  marks: { title: string; pos: number; done: boolean }[];
}

const clamp = (v: number) => Math.max(0, Math.min(100, v));
const num = (v: number) => (Math.abs(v) >= 1000 ? v.toLocaleString('ru-RU') : String(Math.round(v * 10) / 10).replace('.', ','));

export function goalPath(data: AppData, goal: Goal, today: ISODate): GoalPath {
  const start = goal.start ?? goal.createdAt;
  const end = goal.deadline;
  const steps = data.tasks
    .filter((t) => t.goalId === goal.id && !t.repeat)
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));

  let pct = 0;
  let fact: GoalPath['fact'] = [{ date: start, pct: 0 }];
  let aLabel: string, bLabel: string, nowLabel: string;

  const m = goal.measure;
  if (m && m.target !== m.start) {
    const toPct = (v: number) => clamp(((v - m.start) / (m.target - m.start)) * 100);
    const cur = m.log.length ? m.log[m.log.length - 1].value : m.start;
    pct = toPct(cur);
    fact = [...fact, ...m.log.filter((x) => x.date >= start).map((x) => ({ date: x.date, pct: toPct(x.value) }))];
    aLabel = `${num(m.start)} ${m.unit}`.trim();
    bLabel = `${num(m.target)} ${m.unit}`.trim();
    nowLabel = `${num(cur)} ${m.unit}`.trim();
  } else {
    const total = steps.length;
    const doneDays = steps.filter((t) => t.done).map((t) => t.doneLog[t.doneLog.length - 1] ?? today).sort();
    pct = total ? (doneDays.length / total) * 100 : 0;
    doneDays.forEach((d, i) => fact.push({ date: d < start ? start : d, pct: ((i + 1) / total) * 100 }));
    aLabel = 'старт';
    bLabel = total ? `${total} ${total === 1 ? 'шаг' : total < 5 ? 'шага' : 'шагов'}` : 'цель';
    nowLabel = total ? `${doneDays.length} из ${total}` : 'шагов пока нет';
  }
  pct = Math.round(pct);
  if (fact[fact.length - 1].date !== today && today > start) fact.push({ date: today, pct });

  const span = end ? daysBetween(start, end) : 0;
  const plan = end && span > 0 ? Math.round(clamp((daysBetween(start, today) / span) * 100)) : null;

  let status: PathStatus = 'none';
  let statusLabel = 'Без срока';
  if (pct >= 100) [status, statusLabel] = ['done', 'Цель достигнута'];
  else if (plan !== null) {
    const lag = plan - pct;
    [status, statusLabel] = lag <= 5 ? ['ok', 'Идём по плану'] : lag <= 15 ? ['behind', 'Немного отстаём'] : ['late', 'Отстаём'];
  }

  // a pace from a few days says nothing: forecast after a week on the way
  const elapsed = daysBetween(start, today);
  const forecast = pct > 0 && pct < 100 && elapsed >= 7 ? addDays(start, Math.ceil((100 / pct) * elapsed)) : null;

  const marks = steps.map((t, i) => ({ title: t.title, pos: ((i + 1) / steps.length) * 100, done: t.done }));

  return { start, end, pct, plan, status, statusLabel, fact, forecast, aLabel, bLabel, nowLabel, marks };
}

export const mondayOf = (d: ISODate): ISODate => {
  const [y, mo, da] = d.split('-').map(Number);
  const wd = new Date(y, mo - 1, da, 12).getDay();
  return addDays(d, -((wd + 6) % 7));
};

export interface WeekBalance {
  blocks: { name: string; color: string; avg: number; n: number; done: number }[];
  /** One block takes half the week or more. */
  skew: { name: string; share: number } | null;
  /** Spheres scored 4 or lower with nothing planned this week. */
  low: { key: WheelKey; short: string; score: number }[];
  total: number;
}

/** "Баланс недели" from the pult: where this week's tasks go across the wheel's 4 blocks. */
export function weekBalance(data: AppData, monday: ISODate, today: ISODate): WeekBalance {
  const wheelBy = new Map(data.spheres.map((s) => [s.id, wheelOf(data, s.id)]));
  const items = Array.from({ length: 7 }, (_, i) => agenda(data, addDays(monday, i), today)).flat();
  const keyed = items.map((x) => ({ key: wheelBy.get(x.task.sphereId) ?? null, done: x.done })).filter((x) => x.key);
  const blockOf = (k: WheelKey) => WHEEL.find((w) => w.key === k)!.block;

  const blocks = BLOCKS.map((b, i) => {
    const mine = keyed.filter((x) => blockOf(x.key!) === i);
    const scores = WHEEL.filter((w) => w.block === i).map((w) => data.wheel[w.key] ?? 0);
    return { name: b.name, color: b.color, avg: scores.reduce((a, v) => a + v, 0) / scores.length, n: mine.length, done: mine.filter((x) => x.done).length };
  });
  const total = keyed.length;
  const max = blocks.reduce((a, b) => (b.n > a.n ? b : a), blocks[0]);
  const skew = total >= 4 && max.n / total >= 0.5 ? { name: max.name, share: Math.round((max.n / total) * 100) } : null;
  const planned = new Set(keyed.map((x) => x.key));
  const low = WHEEL.filter((w) => (data.wheel[w.key] ?? 0) <= 4 && !planned.has(w.key)).map((w) => ({ key: w.key, short: w.short, score: data.wheel[w.key] ?? 0 }));
  return { blocks, skew, low, total };
}
