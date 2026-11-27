import { STICKY_COLORS } from '../model/defaults';
import type { AppData, ISODate, TaskKind } from '../model/types';
import { agenda, goalProgress, nextStep, sphereOf } from './agenda';
import { goalPath } from './progress';
import { BLOCKS, WHEEL, wheelAvg } from '../model/wheel';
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
  /** Pinned goals as a path from A to B, for the "Путь к цели" widget. */
  paths: {
    id: string;
    title: string;
    emoji: string;
    accent: string;
    pct: number;
    plan: number;
    hasPlan: boolean;
    status: string;
    statusLabel: string;
    aLabel: string;
    bLabel: string;
    nowLabel: string;
    start: ISODate;
    end: ISODate;
    forecast: ISODate;
    fact: { date: ISODate; pct: number }[];
    marks: { pos: number; done: boolean }[];
  }[];
  /** Balance wheel: 12 scores in wheel order with their block color. */
  wheel: { avg: number; spheres: { short: string; score: number; color: string; soft: string }[] };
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

  const paths = data.goals
    .filter((g) => g.pinned && !g.doneAt)
    .map((g) => {
      const p = goalPath(data, g, today);
      const s = sphereOf(data, g.sphereId);
      return {
        id: g.id,
        title: g.title,
        emoji: s.emoji,
        accent: s.color,
        pct: p.pct,
        plan: p.plan ?? 0,
        hasPlan: p.plan !== null,
        status: p.status,
        statusLabel: p.statusLabel,
        aLabel: p.aLabel,
        bLabel: p.bLabel,
        nowLabel: p.nowLabel,
        start: p.start,
        end: p.end ?? '',
        forecast: p.forecast ?? '',
        fact: p.fact.slice(-30),
        marks: p.marks.map((m) => ({ pos: m.pos, done: m.done })),
      };
    });

  const wheel = {
    avg: Math.round(wheelAvg(data.wheel) * 10) / 10,
    spheres: WHEEL.map((w) => ({ short: w.short, score: data.wheel[w.key] ?? 0, color: BLOCKS[w.block].color, soft: BLOCKS[w.block].soft })),
  };

  return { updatedAt: now.toISOString(), stickies, paths, wheel, days: out };
}
