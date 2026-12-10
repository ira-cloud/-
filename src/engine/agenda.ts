import type { AppData, Goal, ISODate, Sphere, Task } from '../model/types';
import { addDays } from './dates';
import { doneOn, fromDoneDue, taskDates } from './recurrence';

export interface AgendaItem {
  task: Task;
  day: ISODate;
  time: string | null;
  done: boolean;
  /** One-off task whose date already passed. */
  overdue: boolean;
  /** Rolled over or moved by hand: «перенесено». */
  moved: boolean;
}

export type Section = 'high' | 'normal' | 'low' | 'done';

export const SECTION_TITLES: Record<Section, string> = {
  high: '🔥 Важное',
  normal: 'Дела',
  low: 'Второстепенное',
  done: '✓ Сделано',
};

/** Splits a day like the big widget: important, regular, secondary, done. */
export function sections(items: AgendaItem[]): { key: Section; items: AgendaItem[] }[] {
  const keyOf = (x: AgendaItem): Section => (x.done ? 'done' : x.task.priority);
  return (['high', 'normal', 'low', 'done'] as Section[])
    .map((key) => ({ key, items: items.filter((x) => keyOf(x) === key) }))
    .filter((s) => s.items.length);
}

const activeGoalIds = (data: AppData) => new Set(data.goals.filter((g) => !g.doneAt).map((g) => g.id));

/** Tasks whose goal is still open (or that have no goal). */
export const liveTasks = (data: AppData): Task[] => {
  const live = activeGoalIds(data);
  // notes («записи») are kept, not done: they never show up as things to do
  return data.tasks.filter((t) => t.kind !== 'note' && (!t.goalId || live.has(t.goalId)));
};

/** Everything due on `day`, sorted: undone first, then by time. Overdue one-offs roll onto today only. */
export function agenda(data: AppData, day: ISODate, today: ISODate): AgendaItem[] {
  const items: AgendaItem[] = [];
  for (const t of liveTasks(data)) {
    if (!t.date) continue;
    const isRollover = t.repeat?.fromDone ? fromDoneDue(t) < day && !t.doneLog.includes(day) : !t.repeat && !t.done && t.date < day;
    if (isRollover && day !== today) continue;
    const dates = t.repeat ? taskDates(t, day, day) : t.date === day || isRollover ? [day] : t.done && t.doneLog.includes(day) ? [day] : [];
    if (!dates.length) continue;
    items.push({
      task: t,
      day,
      time: [...t.times].sort()[0] ?? null,
      done: doneOn(t, day),
      overdue: isRollover,
      moved: isRollover || (!t.repeat && t.moved > 0),
    });
  }
  const rank = { high: 0, normal: 1, low: 2 };
  return items.sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      rank[a.task.priority] - rank[b.task.priority] ||
      (a.time ?? '99').localeCompare(b.time ?? '99') ||
      a.task.title.localeCompare(b.task.title),
  );
}

/** Tasks with no date: "someday" list per goal / sphere. */
export const someday = (data: AppData): Task[] => liveTasks(data).filter((t) => !t.date && !t.done);

/** Steps of a goal: done count over all non-repeating steps (repeating habits are not counted). */
export function goalProgress(data: AppData, goalId: string): { done: number; total: number } {
  const steps = data.tasks.filter((t) => t.goalId === goalId && !t.repeat && t.kind !== 'note');
  return { done: steps.filter((t) => t.done).length, total: steps.length };
}

/** The nearest undone step of a goal: dated first by date, then undated. */
export function nextStep(data: AppData, goalId: string, today: ISODate): Task | null {
  const steps = data.tasks.filter((t) => t.goalId === goalId && !(t.repeat ? false : t.done));
  const dated = steps
    .map((t) => ({ t, d: t.repeat ? taskDates(t, today, addDays(today, 400)).find((d) => !t.doneLog.includes(d)) ?? null : t.date }))
    .filter((x) => x.d)
    .sort((a, b) => a.d!.localeCompare(b.d!));
  if (dated.length) return dated[0].t;
  return steps.find((t) => !t.date) ?? null;
}

/** Last day anything was done for the goal, or when it was created. */
export function lastActivity(data: AppData, goal: Goal): ISODate {
  let last = goal.createdAt;
  for (const t of data.tasks) {
    if (t.goalId !== goal.id) continue;
    for (const d of t.doneLog) if (d > last) last = d;
  }
  return last;
}

export const sphereOf = (data: AppData, id: string): Sphere =>
  data.spheres.find((s) => s.id === id) ?? { id, name: 'Без папки', emoji: '•', color: '#999999', order: 999, wheel: null, parentId: null };

/** The most recent day the task was done ("последний раз"). */
export const lastDone = (t: Task): ISODate | null => (t.doneLog.length ? t.doneLog[t.doneLog.length - 1] : null);
