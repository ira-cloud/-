import type { AppData, ISODate } from '../model/types';
import { agenda, sphereOf } from './agenda';
import { addDays } from './dates';

/** One reminder for the «СКР» shortcut: it creates it in Apple Reminders. Field names are what the shortcut reads. */
export interface ReminderItem {
  key: string;
  title: string;
  /** "YYYY-MM-DD HH:MM", local time. */
  due: string;
  notes: string;
  list: string;
}

/** A short fingerprint so an edited task (new title or time) goes out again. */
const hash = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
};

/**
 * Open tasks of the next `days` days that are not yet in Apple Reminders.
 * Tasks without a time get the morning time so iPhone still rings. Several times → the first one, the rest in the notes.
 */
export function remindersToSend(data: AppData, today: ISODate, days = 14, appUrl = ''): ReminderItem[] {
  const sent = new Set(data.reminderKeys);
  const out: ReminderItem[] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i);
    for (const x of agenda(data, day, today)) {
      if (x.done) continue;
      const t = x.task;
      const times = [...t.times].sort();
      const time = times[0] ?? data.settings.morningTime;
      const s = sphereOf(data, t.sphereId);
      const goal = t.goalId ? data.goals.find((g) => g.id === t.goalId) : null;
      const prefix = t.kind === 'alarm' ? '⏰ ' : t.kind === 'call' ? '📞 ' : t.kind === 'message' ? '✉️ ' : '';
      const title = `${t.priority === 'high' ? '🔥 ' : ''}${prefix}${s.emoji} ${t.title}`;
      // ':2' — keys from the first version (sent before the shortcut existed) no longer count
      const key = `${t.id}:${day}:${hash(title + time)}:2`;
      if (sent.has(key)) continue;
      const notes = [
        t.note,
        t.kind === 'message' && t.message ? `Текст: ${t.message}` : '',
        (t.kind === 'call' || t.kind === 'message') && t.phone ? `Номер: ${t.phone}` : '',
        times.length > 1 ? `Ещё в ${times.slice(1).join(', ')}` : '',
        goal ? `Цель: ${goal.title}` : '',
        t.kind === 'message' && appUrl ? `Отправить из СКР: ${appUrl}#send-${t.id}` : '',
      ]
        .filter(Boolean)
        .join('\n');
      out.push({ key, title, due: `${day} ${time}`, notes, list: s.name });
    }
  }
  return out;
}

/** What goes to the clipboard: the «СКР» shortcut reads it with «Получить буфер обмена». */
export const remindersPayload = (items: ReminderItem[]) =>
  JSON.stringify({ items: items.map(({ title, due, notes, list }) => ({ title, due, notes, list })) });

/** Runs the «СКР» shortcut. The data travels through the clipboard: simpler to build and no length limit. */
export const SHORTCUT_URL = `shortcuts://run-shortcut?name=${encodeURIComponent('СКР')}`;

/** Remember what was sent; forget keys older than a month. */
export const markSent = (data: AppData, keys: string[], today: ISODate): AppData => {
  const cutoff = addDays(today, -31);
  const keep = data.reminderKeys.filter((k) => (k.split(':')[1] ?? '') >= cutoff);
  return { ...data, reminderKeys: [...new Set([...keep, ...keys])] };
};
