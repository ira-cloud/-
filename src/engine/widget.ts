import { STICKY_COLORS } from '../model/defaults';
import type { AppData, ISODate } from '../model/types';
import { agenda, goalProgress, nextStep, sphereOf } from './agenda';
import { addDays } from './dates';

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
  days: { date: ISODate; items: { title: string; time: string | null; emoji: string; done: boolean }[] }[];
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
      items: agenda(data, day, today).map((x) => ({
        title: x.task.title,
        time: x.time,
        emoji: sphereOf(data, x.task.sphereId).emoji,
        done: x.done,
      })),
    });
  }

  return { updatedAt: now.toISOString(), stickies, days: out };
}
