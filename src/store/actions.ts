import type { AppData, Goal, ISODate, Sphere, Task, WheelKey } from '../model/types';
import { doneOn } from '../engine/recurrence';

/** Pure state transitions. The store applies them and persists the result. */

let counter = 0;
export const newId = (prefix: string) => `${prefix}_${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export type GoalInput = Omit<Goal, 'id' | 'createdAt' | 'doneAt' | 'start' | 'measure' | 'photos'> & Partial<Pick<Goal, 'start' | 'measure' | 'photos'>>;
type Optional = 'note' | 'priority' | 'kind' | 'phone' | 'message' | 'channel' | 'tabId' | 'warn' | 'photos';
export type TaskInput = Omit<Task, 'id' | 'createdAt' | 'done' | 'doneLog' | 'moved' | Optional> & Partial<Pick<Task, Optional>>;

export const addGoal = (d: AppData, g: GoalInput, today: ISODate): AppData => ({
  ...d,
  goals: [...d.goals, { start: null, measure: null, photos: [], ...g, id: newId('g'), createdAt: today, doneAt: null }],
});

export const updateGoal = (d: AppData, id: string, patch: Partial<Goal>): AppData => ({
  ...d,
  goals: d.goals.map((g) => (g.id === id ? { ...g, ...patch, id } : g)),
});

/** Deletes a goal and its steps. */
export const deleteGoal = (d: AppData, id: string): AppData => ({
  ...d,
  goals: d.goals.filter((g) => g.id !== id),
  tasks: d.tasks.filter((t) => t.goalId !== id),
});

export const addTask = (d: AppData, t: TaskInput, today: ISODate): AppData => ({
  ...d,
  tasks: [...d.tasks, { note: '', priority: 'normal', kind: 'task', phone: null, message: '', channel: 'sms', tabId: null, warn: null, photos: [], ...t, id: newId('t'), createdAt: today, done: false, doneLog: [], moved: 0 }],
});

export const updateTask = (d: AppData, id: string, patch: Partial<Task>): AppData => ({
  ...d,
  tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch, id } : t)),
});

export const deleteTask = (d: AppData, id: string): AppData => ({ ...d, tasks: d.tasks.filter((t) => t.id !== id) });

/** Toggle done for that day. Every done is logged with its day, which drives the goal nudges. */
export const toggleDone = (d: AppData, id: string, day: ISODate): AppData =>
  ({
    ...d,
    tasks: d.tasks.map((t) => {
      if (t.id !== id) return t;
      const was = doneOn(t, day);
      if (t.repeat) {
        const doneLog = was ? t.doneLog.filter((x) => x !== day) : [...t.doneLog, day].sort();
        // «от последнего раза»: the next date counts from the day it was done, like the pult's personal list
        if (t.repeat.fromDone && !was) return { ...t, doneLog, prevDate: t.date, date: day } as Task;
        if (t.repeat.fromDone && was && (t as Task & { prevDate?: string }).prevDate) {
          const { prevDate, ...rest } = t as Task & { prevDate?: string };
          return { ...rest, doneLog, date: prevDate! };
        }
        return { ...t, doneLog };
      }
      return was
        ? { ...t, done: false, doneLog: t.doneLog.slice(0, -1) }
        : { ...t, done: true, doneLog: [...t.doneLog, day].sort() };
    }),
  });

/** Move a one-off task to another day (e.g. "на завтра"). */
export const moveTask = (d: AppData, id: string, to: ISODate): AppData => {
  const t = d.tasks.find((x) => x.id === id);
  return t ? updateTask(d, id, { date: to, done: false, moved: t.moved + 1 }) : d;
};

/** Done marks made from the widget while the app was closed: [taskId, day] pairs. Only marks, never unmarks twice. */
export const applyWidgetMarks = (d: AppData, marks: { id: string; day: ISODate; done: boolean }[]): AppData =>
  marks.reduce((acc, m) => {
    const t = acc.tasks.find((x) => x.id === m.id);
    return t && doneOn(t, m.day) !== m.done ? toggleDone(acc, m.id, m.day) : acc;
  }, d);

export const upsertSphere = (d: AppData, s: Sphere): AppData => ({
  ...d,
  spheres: d.spheres.some((x) => x.id === s.id) ? d.spheres.map((x) => (x.id === s.id ? s : x)) : [...d.spheres, s],
});

/** Removing a sphere is only allowed when nothing is in it. */
export const deleteSphere = (d: AppData, id: string): AppData =>
  d.goals.some((g) => g.sphereId === id) || d.tasks.some((t) => t.sphereId === id)
    ? d
    : { ...d, spheres: d.spheres.filter((s) => s.id !== id) };

/** Balance wheel: set one sphere's score and keep this week's snapshot. */
export const setWheel = (d: AppData, key: WheelKey, score: number, week: ISODate): AppData => {
  const wheel = { ...d.wheel, [key]: Math.max(0, Math.min(10, Math.round(score))) };
  const history = d.wheelHistory.filter((h) => h.week !== week);
  return { ...d, wheel, wheelHistory: [...history, { week, scores: wheel }].sort((a, b) => a.week.localeCompare(b.week)).slice(-104) };
};

/** "Where I am now" for a goal measured in numbers. One value per day. */
export const logMeasure = (d: AppData, goalId: string, value: number, day: ISODate): AppData =>
  ({
    ...d,
    goals: d.goals.map((g) =>
      g.id === goalId && g.measure
        ? { ...g, measure: { ...g.measure, log: [...g.measure.log.filter((x) => x.date !== day), { date: day, value }].sort((a, b) => a.date.localeCompare(b.date)) } }
        : g,
    ),
  });

export const addTab = (d: AppData, sphereId: string, name: string): AppData => ({
  ...d,
  spheres: d.spheres.map((s) => (s.id === sphereId ? { ...s, tabs: [...s.tabs, { id: newId('tab'), name }] } : s)),
});

export const deleteTab = (d: AppData, sphereId: string, tabId: string): AppData => ({
  ...d,
  spheres: d.spheres.map((s) => (s.id === sphereId ? { ...s, tabs: s.tabs.filter((t) => t.id !== tabId) } : s)),
  tasks: d.tasks.map((t) => (t.tabId === tabId ? { ...t, tabId: null } : t)),
});
