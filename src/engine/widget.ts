import { STICKY_COLORS } from '../model/defaults';
import type { AppData, ISODate, TaskKind } from '../model/types';
import { agenda, goalProgress, nextStep, sphereOf } from './agenda';
import { addDays } from './dates';

export interface WidgetItem {
  /** Task id: the widget's checkbox sends it back to the app. */
  id: string;
  title: string;
  /** First line of the details. */
  note: string;
  time: string | null;
  /** Several reminder times, e.g. "09:00, 11:00 +5". */
  times: string;
  emoji: string;
  color: string;
  done: boolean;
  priority: 'high' | 'normal' | 'low';
  kind: TaskKind;
  /** Prepared text for kind = 'message' (first 200 chars). */
  message: string;
  phone: string | null;
  moved: boolean;
  goal: string | null;
}

/** What the iOS widget reads from the shared App Group. Field names must match Widget.swift. */
export interface WidgetSnapshot {
  updatedAt: string;
  stickies: {
    id: string;
    title: string;
    note: string;
    emoji: string;
    /** Sticky paper color, hex. */
    paper: string;
    /** Sphere accent color, hex. */
    accent: string;
    deadline: ISODate | null;
    next: string | null;
    done: number;
    total: number;
  }[];
  /** Tasks for today and the next days, so the widget is right after midnight without opening the app. */
  days: { date: ISODate; items: WidgetItem[] }[];
}

export function buildSnapshot(data: AppData, today: ISODate, now: Date, days = 7): WidgetSnapshot {
  const stickies = data.goals
    .filter((g) => g.pinned && !g.doneAt)
    .map((g, i) => {
      const s = sphereOf(data, g.sphereId);
      const p = goalProgress(data, g.id);
      return {
        id: g.id,
        title: g.title,
        note: g.note,
        emoji: s.emoji,
        paper: STICKY_COLORS[i % STICKY_COLORS.length],
        accent: s.color,
        deadline: g.deadline,
        next: nextStep(data, g.id, today)?.title ?? null,
        done: p.done,
        total: p.total,
      };
    });

  const out: WidgetSnapshot['days'] = [];
  for (let i = 0; i < days; i++) {
    const day = addDays(today, i);
    out.push({
      date: day,
      items: agenda(data, day, today).map((x): WidgetItem => {
        const s = sphereOf(data, x.task.sphereId);
        const times = [...x.task.times].sort();
        return {
          id: x.task.id,
          title: x.task.title,
          note: x.task.note.split('\n')[0].slice(0, 120),
          time: x.time,
          times: times.length > 3 ? `${times[0]} и ещё ${times.length - 1}` : times.join(', '),
          emoji: s.emoji,
          color: s.color,
          done: x.done,
          priority: x.task.priority,
          kind: x.task.kind,
          phone: x.task.phone,
          message: x.task.kind === 'message' ? x.task.message.slice(0, 200) : '',
          moved: x.moved,
          goal: x.task.goalId ? data.goals.find((g) => g.id === x.task.goalId)?.title ?? null : null,
        };
      }),
    });
  }

  return { updatedAt: now.toISOString(), stickies, days: out };
}
