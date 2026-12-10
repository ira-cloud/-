import type { AppData, HHMM } from '../model/types';
import { agenda, lastActivity, liveTasks, sphereOf } from './agenda';
import { addDays, addMonths, at, daysBetween, toISO } from './dates';
import { doneOn, taskDates } from './recurrence';

export type NotificationKind = 'task' | 'morning' | 'evening' | 'nudge' | 'deadline';

export interface PlannedNotification {
  id: string;
  kind: NotificationKind;
  date: Date;
  title: string;
  body: string;
  /** Task or goal the notification is about, to open it on tap. */
  ref: { taskId?: string; goalId?: string; phone?: string; send?: boolean };
  /** Breaks through Focus / silent summary: alarms and important tasks. */
  urgent?: boolean;
}

/** An alarm rings at its time and again after 5 and 10 minutes, unless marked done (marking replans). */
export const ALARM_REPEATS_MIN = [0, 5, 10];

export interface PlanOptions {
  /** How many days ahead to plan. The app replans on every change and every launch. */
  days: number;
  /** iOS keeps at most 64 pending local notifications; leave room. */
  max: number;
}

const DEFAULTS: PlanOptions = { days: 7, max: 60 };

const shift = (t: HHMM, minutes: number): HHMM => {
  const [h, m] = t.split(':').map(Number);
  const total = Math.min(23 * 60 + 59, Math.max(0, h * 60 + m + minutes));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
};

const list = (titles: string[], limit = 4) =>
  titles.slice(0, limit).join(' · ') + (titles.length > limit ? ` и ещё ${titles.length - limit}` : '');

/**
 * Every local notification for the next `days` days, soonest first, capped at `max`.
 * Pure: the same data and `now` always give the same plan, so it is safe to cancel-all and reschedule.
 */
export function planNotifications(data: AppData, now: Date, opts: Partial<PlanOptions> = {}): PlannedNotification[] {
  const { days, max } = { ...DEFAULTS, ...opts };
  const today = toISO(now);
  const last = addDays(today, days - 1);
  const out: PlannedNotification[] = [];
  const push = (n: PlannedNotification) => {
    if (n.date.getTime() > now.getTime()) out.push(n);
  };
  const { settings } = data;

  // 1. Tasks at their own times
  for (const t of liveTasks(data)) {
    if (!t.times.length || !t.date) continue;
    // a one-off that is already overdue is not rung again; it shows up in the digests instead
    const dates = t.repeat ? taskDates(t, today, last) : !t.done && t.date >= today && t.date <= last ? [t.date] : [];
    const s = sphereOf(data, t.sphereId);
    const goal = t.goalId ? data.goals.find((g) => g.id === t.goalId) : null;
    for (const day of dates) {
      if (doneOn(t, day)) continue;
      for (const time of t.times) {
        const base = at(day, time);
        const title =
          t.kind === 'alarm'
            ? `⏰ ${t.title}`
            : t.kind === 'call'
              ? `📞 Позвонить: ${t.title}`
              : t.kind === 'message'
                ? `✉️ Написать: ${t.title}`
                : `${t.priority === 'high' ? '🔥 ' : ''}${s.emoji} ${t.title}`;
        const context = goal ? `Шаг к цели «${goal.title}»` : s.name;
        const body =
          t.kind === 'message'
            ? `«${t.message.length > 90 ? `${t.message.slice(0, 90)}…` : t.message}»\nНажми — текст уже готов, останется только отправить.`
            : [t.kind === 'call' && t.phone ? `${t.phone} — нажми, чтобы позвонить` : '', t.note, !t.note || t.kind === 'call' ? context : '']
                .filter(Boolean)
                .join('\n');
        const repeats = t.kind === 'alarm' ? ALARM_REPEATS_MIN : [0];
        for (const m of repeats) {
          push({
            id: `task:${t.id}:${day}:${time}${m ? `+${m}` : ''}`,
            kind: 'task',
            date: new Date(base.getTime() + m * 60_000),
            title: m ? `${title} (ещё раз)` : title,
            body,
            ref: {
              taskId: t.id,
              goalId: goal?.id,
              phone: t.kind === 'call' && t.phone ? t.phone : undefined,
              send: t.kind === 'message' || undefined,
            },
            urgent: t.kind !== 'task' || t.priority === 'high',
          });
        }
      }
    }
  }

  // 1b. "Тревога заранее": a heads-up N days / weeks / months before the date
  const warnTime = settings.morningOn ? shift(settings.morningTime, 30) : '10:00';
  for (const t of data.tasks.filter((x) => x.kind === 'note' || liveTasks(data).includes(x))) {
    if (!t.warn || !t.date || t.warn.n <= 0) continue;
    const back = (d: string) => (t.warn!.u === 'm' ? addMonths(d, -t.warn!.n) : addDays(d, -(t.warn!.u === 'w' ? 7 : 1) * t.warn!.n));
    const ahead = t.warn.u === 'm' ? addMonths(last, t.warn.n) : addDays(last, (t.warn.u === 'w' ? 7 : 1) * t.warn.n);
    const dates = (t.repeat && t.kind !== 'note' ? taskDates(t, today, ahead) : !t.done && t.date >= today ? [t.date] : []).filter((d) => d > today);
    const s = sphereOf(data, t.sphereId);
    const unit = { d: 'дн.', w: 'нед.', m: 'мес.' }[t.warn.u];
    for (const due of dates) {
      if (doneOn(t, due)) continue;
      // the heads-up day already passed when the item was just added (паспорт истекает через 3 недели, тревога «за месяц»): warn today, once
      const day = back(due) < today && t.createdAt === today ? today : back(due);
      if (day < today || day > last) continue;
      push({
        id: `warn:${t.id}:${due}`,
        kind: 'task',
        date: at(day, warnTime),
        title: `⚠️ Через ${t.warn.n} ${unit}: ${t.title}`,
        body:
          t.kind === 'note'
            ? `${s.emoji} ${due.split('-').reverse().join('.')} — дата в записи. Продли, обнови или подготовься заранее.`
            : `${s.emoji} Срок ${due.split('-').reverse().join('.')}. Запишись или подготовься заранее.`,
        ref: { taskId: t.id },
      });
    }
  }

  // 2. Morning plan and evening check, per day
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i);
    const items = agenda(data, day, today);
    const open = items.filter((x) => !x.done);
    const overdue = open.filter((x) => x.overdue).length;

    if (settings.morningOn) {
      const deadlines = data.goals.filter((g) => !g.doneAt && g.deadline === day);
      const pinned = data.goals.find((g) => g.pinned && !g.doneAt);
      const titles = open.map((x) => `${x.task.priority === 'high' ? '🔥 ' : ''}${x.time ? `${x.time} ` : ''}${x.task.title}`);
      push({
        id: `morning:${day}`,
        kind: 'morning',
        date: at(day, settings.morningTime),
        title: open.length ? `Доброе утро! На сегодня дел: ${open.length}` : 'Доброе утро!',
        body: [
          deadlines.length ? `Сегодня срок: ${deadlines.map((g) => g.title).join(', ')}.` : '',
          open.length ? list(titles) : pinned ? `Свободный день. Один шаг к цели «${pinned.title}»?` : 'Дел на сегодня нет. Загляни в цели.',
          overdue ? `Перенесено со вчера: ${overdue}.` : '',
        ]
          .filter(Boolean)
          .join(' '),
        ref: {},
      });
    }

    // evening for future days assumes nothing gets done; marking something done replans and drops it
    if (settings.eveningOn && open.length) {
      push({
        id: `evening:${day}`,
        kind: 'evening',
        date: at(day, settings.eveningTime),
        title: `Не отмечено за сегодня: ${open.length}`,
        body: `${list(open.map((x) => x.task.title), 3)}. Отметь сделанное или перенеси на завтра.`,
        ref: {},
      });
    }
  }

  // 3. Goal nudges ("давно не было шагов") and deadline warnings
  const nudgeTime = settings.morningOn ? shift(settings.morningTime, 15) : '12:00';
  for (const g of data.goals) {
    if (g.doneAt) continue;
    const s = sphereOf(data, g.sphereId);

    if (settings.nudgesOn && g.nudgeDays && g.nudgeDays > 0) {
      const lastDay = lastActivity(data, g);
      let due = addDays(lastDay, g.nudgeDays);
      if (due < today) due = today;
      for (let day = due; day <= last; day = addDays(day, g.nudgeDays)) {
        const idle = daysBetween(lastDay, day);
        push({
          id: `nudge:${g.id}:${day}`,
          kind: 'nudge',
          date: at(day, nudgeTime),
          title: `${s.emoji} Как там «${g.title}»?`,
          body: `${idle} дн. без шагов к цели. Что одно маленькое дело можно сделать сегодня?`,
          ref: { goalId: g.id },
        });
      }
    }

    if (g.deadline) {
      for (const before of [7, 1, 0]) {
        const day = addDays(g.deadline, -before);
        if (day < today || day > last) continue;
        push({
          id: `deadline:${g.id}:${before}`,
          kind: 'deadline',
          date: at(day, '10:00'),
          title: before === 0 ? `${s.emoji} Сегодня срок цели` : `${s.emoji} До срока цели ${before === 1 ? 'один день' : 'неделя'}`,
          body: `«${g.title}». Посмотри, что осталось сделать.`,
          ref: { goalId: g.id },
        });
      }
    }
  }

  return out.sort((a, b) => a.date.getTime() - b.date.getTime() || a.id.localeCompare(b.id)).slice(0, max);
}

