import type { HHMM, ISODate } from '../model/types';

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar day of a Date. */
export const toISO = (d: Date): ISODate => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Noon on that local day: safe from DST edges when adding days. */
export const fromISO = (s: ISODate): Date => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
};

export const addDays = (s: ISODate, n: number): ISODate => {
  const d = fromISO(s);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

/** Adds months, clamping to the month's last day (31 Jan + 1 month = 28/29 Feb). */
export const addMonths = (s: ISODate, n: number): ISODate => {
  const d = fromISO(s);
  const day = d.getDate();
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, last));
  return toISO(target);
};

export const weekday = (s: ISODate): number => fromISO(s).getDay();

export const daysBetween = (a: ISODate, b: ISODate): number =>
  Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86_400_000);

/** Local Date at that day and time. */
export const at = (day: ISODate, time: HHMM): Date => {
  const [y, m, d] = day.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
};

export const isValidTime = (t: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
export const WEEKDAY_SHORT = WEEKDAYS;

/** "сегодня", "завтра", "пт, 5 дек". */
export const humanDay = (s: ISODate, today: ISODate): string => {
  const diff = daysBetween(today, s);
  if (diff === 0) return 'сегодня';
  if (diff === 1) return 'завтра';
  if (diff === -1) return 'вчера';
  const d = fromISO(s);
  const base = `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return d.getFullYear() === fromISO(today).getFullYear() ? base : `${base} ${d.getFullYear()}`;
};

/** "через 12 дн." / "просрочено на 3 дн." */
export const countdown = (deadline: ISODate, today: ISODate): string => {
  const diff = daysBetween(today, deadline);
  if (diff === 0) return 'срок сегодня';
  if (diff > 0) return `осталось ${diff} дн.`;
  return `просрочено на ${-diff} дн.`;
};
