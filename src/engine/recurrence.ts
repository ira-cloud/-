import type { ISODate, Repeat, Task } from '../model/types';
import { addDays, addMonths, daysBetween, weekday } from './dates';

/** The k-th date of a repeat from its anchor (k = 0 is the anchor). Months are counted from the anchor so 31st stays 31st/last day. */
const nth = (r: Repeat, start: ISODate, k: number): ISODate => {
  const n = Math.max(1, r.n);
  switch (r.u) {
    case 'd':
      return addDays(start, k * n);
    case 'w':
      return addDays(start, 7 * k * n);
    case 'm':
      return addMonths(start, k * n);
    case 'y':
      return addMonths(start, 12 * k * n);
  }
};

const hasWeekdays = (r: Repeat) => !!r.weekdays && r.weekdays.length > 0 && r.weekdays.length < 7;

/**
 * All dates of a repeating task from its anchor `start` that fall in [from, to].
 * With weekdays set, "every n weeks on Mon/Wed" — the anchor's week and every n-th week after it.
 */
export function occurrences(r: Repeat, start: ISODate, from: ISODate, to: ISODate): ISODate[] {
  const out: ISODate[] = [];
  if (to < from) return out;

  if (hasWeekdays(r)) {
    const days = new Set(r.weekdays);
    const weeks = r.u === 'w' ? Math.max(1, r.n) : 1;
    // Monday of the anchor's week
    const anchorMon = addDays(start, -((weekday(start) + 6) % 7));
    for (let d = start > from ? start : from; d <= to; d = addDays(d, 1)) {
      if (!days.has(weekday(d))) continue;
      const weekIdx = Math.floor(daysBetween(anchorMon, d) / 7);
      if (weekIdx % weeks === 0) out.push(d);
    }
    return out;
  }

  for (let k = 0; k < 100_000; k++) {
    const d = nth(r, start, k);
    if (d > to) break;
    if (d >= from) out.push(d);
  }
  return out;
}

/** The first occurrence strictly after `after`. */
export function nextAfter(r: Repeat, start: ISODate, after: ISODate): ISODate {
  const n = Math.max(1, r.n);
  const from = addDays(after, 1);
  const to =
    r.u === 'y' ? addMonths(after, 12 * n + 1) : r.u === 'm' ? addMonths(after, n + 1) : addDays(after, (r.u === 'w' ? 7 * n : n) + 8);
  return occurrences(r, start, from, to)[0] ?? addDays(after, 1);
}

/** Dates in [from, to] on which the task is due. Undone one-off tasks past due show on `from` (they roll over). */
export function taskDates(t: Task, from: ISODate, to: ISODate): ISODate[] {
  if (!t.date) return [];
  if (t.repeat) return occurrences(t.repeat, t.date, from, to);
  if (t.done) return [];
  if (t.date < from) return [from];
  return t.date <= to ? [t.date] : [];
}

/** Is the task due on `day` (including overdue one-offs rolled to today)? */
export const isDueOn = (t: Task, day: ISODate): boolean => taskDates(t, day, day).length > 0;

/** Marked done for that specific day? */
export const doneOn = (t: Task, day: ISODate): boolean => (t.repeat ? t.doneLog.includes(day) : t.done);

/** Human label: "каждый день", "каждые 2 нед. пн, ср". */
export function repeatLabel(r: Repeat): string {
  const n = Math.max(1, r.n);
  const unit = { d: ['день', 'дн.'], w: ['неделю', 'нед.'], m: ['месяц', 'мес.'], y: ['год', 'г.'] }[r.u];
  let s = n === 1 ? `каждый ${unit[0]}`.replace('каждый неделю', 'каждую неделю') : `каждые ${n} ${unit[1]}`;
  if (hasWeekdays(r)) {
    const names = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
    const order = [1, 2, 3, 4, 5, 6, 0];
    s += ': ' + order.filter((d) => r.weekdays!.includes(d)).map((d) => names[d]).join(', ');
  }
  return s;
}
