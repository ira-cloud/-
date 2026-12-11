import type { AppData, ISODate, Task } from '../model/types';
import { liveTasks, sphereOf } from './agenda';
import { addDays, daysBetween } from './dates';
import { fromDoneDue, nextAfter } from './recurrence';
import { childrenOf, withDescendants } from './tree';

/** Next date a task is due: one-offs their date, repeats their next undone date. Null = no date or done. */
export const nextDue = (t: Task, today: ISODate): ISODate | null => {
  if (!t.date) return null;
  if (!t.repeat) return t.done ? null : t.date;
  if (t.repeat.fromDone) return fromDoneDue(t);
  if (t.date >= today && !t.doneLog.includes(t.date)) return t.date;
  let d = t.date < today ? nextAfter(t.repeat, t.date, addDays(today, -1)) : t.date;
  for (let i = 0; i < 50 && t.doneLog.includes(d); i++) d = nextAfter(t.repeat, t.date, d);
  return d;
};

export interface FolderItem {
  task: Task;
  due: ISODate | null;
  /** Days until due; negative = overdue. Null without a date. */
  inDays: number | null;
  done: boolean;
}

export interface Folder {
  key: string;
  title: string;
  hint: string;
  color: string;
  /** Paper color of the folder. */
  paper: string;
  items: FolderItem[];
}

export type FolderMode = 'priority' | 'spheres' | 'goals';

/** Most urgent first: overdue, then by date and time, then without a date. */
const byUrgency = (a: FolderItem, b: FolderItem) =>
  (a.due ?? '9999').localeCompare(b.due ?? '9999') ||
  ([...a.task.times].sort()[0] ?? '99').localeCompare([...b.task.times].sort()[0] ?? '99') ||
  a.task.title.localeCompare(b.task.title);

/**
 * Everything to do, in folders. 'priority': 🔴 горит (overdue or today and important), 🔥 важное, обычное, второстепенное, ✓ сделано (7 days).
 * 'spheres' and 'goals': one folder each. Inside every folder the most urgent comes first.
 */
export function folders(data: AppData, today: ISODate, mode: FolderMode): Folder[] {
  const open: FolderItem[] = [];
  for (const t of liveTasks(data)) {
    const due = nextDue(t, today);
    if (!t.repeat && t.done) continue;
    // undated checklists and their points live in their folder, not in the piles
    if (!t.date && (t.kind === 'list' || t.listId)) continue;
    open.push({ task: t, due, inDays: due ? daysBetween(today, due) : null, done: false });
  }
  const weekAgo = addDays(today, -7);
  const done: FolderItem[] = data.tasks
    .filter((t) => t.kind !== 'note' && t.kind !== 'list' && !t.listId && !t.repeat && t.done && (t.doneLog[t.doneLog.length - 1] ?? '') >= weekAgo)
    .map((t) => ({ task: t, due: t.doneLog[t.doneLog.length - 1] ?? null, inDays: null, done: true }))
    .sort((a, b) => (b.due ?? '').localeCompare(a.due ?? ''));

  let out: Folder[];
  if (mode === 'priority') {
    const burning = (x: FolderItem) => x.inDays !== null && (x.inDays < 0 || (x.inDays === 0 && x.task.priority === 'high'));
    out = [
      { key: 'fire', title: 'Горит', hint: 'просрочено и важное на сегодня', color: '#C0563F', paper: '#FFE1D9', items: open.filter(burning) },
      { key: 'high', title: 'Важное', hint: 'приоритет', color: '#D9776B', paper: '#FFEBD6', items: open.filter((x) => !burning(x) && x.task.priority === 'high') },
      { key: 'normal', title: 'Обычное', hint: 'дела по плану', color: '#3473c9', paper: '#E3EDFB', items: open.filter((x) => !burning(x) && x.task.priority === 'normal') },
      { key: 'low', title: 'Второстепенное', hint: 'когда будет время', color: '#8A8178', paper: '#EFEBE4', items: open.filter((x) => !burning(x) && x.task.priority === 'low') },
    ];
  } else if (mode === 'spheres') {
    out = childrenOf(data, null).map((s) => {
      const ids = withDescendants(data, s.id);
      return { key: s.id, title: `${s.emoji} ${s.name}`, hint: '', color: s.color, paper: s.color + '1f', items: open.filter((x) => ids.has(x.task.sphereId)) };
    });
  } else {
    const goals = data.goals.filter((g) => !g.doneAt);
    out = [
      ...goals.map((g) => {
        const s = sphereOf(data, g.sphereId);
        return { key: g.id, title: `${s.emoji} ${g.title}`, hint: s.name, color: s.color, paper: s.color + '1f', items: open.filter((x) => x.task.goalId === g.id) };
      }),
      { key: 'none', title: 'Без цели', hint: 'дела сфер', color: '#8A8178', paper: '#EFEBE4', items: open.filter((x) => !x.task.goalId) },
    ];
  }
  out.forEach((f) => f.items.sort(byUrgency));
  return [...out, { key: 'done', title: 'Сделано', hint: 'за 7 дней', color: '#3c8f4c', paper: '#E1F1E3', items: done }];
}

/** "просрочено 2 дн.", "сегодня", "завтра", "через 5 дн.", "без срока". */
export const dueLabel = (x: FolderItem): string => {
  if (x.done) return 'сделано';
  if (x.inDays === null) return 'без срока';
  if (x.inDays < 0) return `просрочено ${-x.inDays} дн.`;
  if (x.inDays === 0) return 'сегодня';
  if (x.inDays === 1) return 'завтра';
  return `через ${x.inDays} дн.`;
};
