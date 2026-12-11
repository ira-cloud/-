/** Dates are local calendar days as "YYYY-MM-DD"; times are local "HH:MM". */
export type ISODate = string;
export type HHMM = string;

/** The 12 spheres of the balance wheel, as in pult-planerok «Личное». */
export type WheelKey =
  | 'health' | 'rest' | 'spirit'
  | 'goals' | 'partners' | 'learn'
  | 'budget' | 'savings' | 'invest'
  | 'love' | 'family' | 'friends';

/** A folder: Инстаграм, Здоровье, Документы, Бизнес… Folders nest: a subfolder has parentId. */
export interface Sphere {
  id: string;
  name: string;
  emoji: string;
  color: string;
  order: number;
  /** Which balance-wheel sphere its tasks count toward. Null in a subfolder = same as its parent. */
  wheel: WheelKey | null;
  /** The folder it sits in; null = top level. */
  parentId: string | null;
}

/** A goal measured in numbers: from point A to point B ("5 000 → 20 000 подписчиков"). */
export interface Measure {
  start: number;
  target: number;
  unit: string;
  /** Values entered over time; the last one is "where I am now". */
  log: { date: ISODate; value: number }[];
}

/** A goal inside a sphere. Pinned goals are the "stickies" on the home-screen widget. */
export interface Goal {
  id: string;
  sphereId: string;
  title: string;
  /** Why it matters / the sticky text that stays in sight. */
  note: string;
  /** When the way to the goal starts (point A). Defaults to createdAt. */
  start: ISODate | null;
  deadline: ISODate | null;
  /** Vision board: photo ids. */
  photos: string[];
  /** Numbers for point A → point B. Without it progress is counted by steps. */
  measure: Measure | null;
  pinned: boolean;
  /** Nudge if nothing was done for this goal for N days; null = never. */
  nudgeDays: number | null;
  createdAt: ISODate;
  doneAt: ISODate | null;
}

/**
 * How a task repeats, after the pult-planerok rules:
 * every n days / weeks / months / years, optionally only on given weekdays (0 = Sunday).
 */
export interface Repeat {
  n: number;
  u: 'd' | 'w' | 'm' | 'y';
  weekdays?: number[];
  /** Only in these months (0 = January), e.g. a peel only in autumn–winter. */
  season?: number[];
  /** Move each date to the nearest Saturday or Sunday. */
  weekend?: boolean;
  /** Count the next time from the day it was actually done ("педикюр каждые 3 месяца"). */
  fromDone?: boolean;
}

/** Важное / обычное / второстепенное. */
export type Priority = 'high' | 'normal' | 'low';

/**
 * task  — обычное дело;
 * alarm — «будильник»: звенит громко (time-sensitive), повторяет через 5 и 10 минут, пока не отмечено;
 * call  — «позвонить»: в уведомлении и виджете есть номер, нажатие открывает звонок.
 * message — «написать»: текст готов заранее; в нужное время напоминание, нажатие открывает SMS / WhatsApp с этим текстом.
 * note  — «запись»: не дело, а то, что надо хранить: паспорт, бронь, договор. Без галочки; дата — например, срок действия.
 * list  — «список с галочками»: косметичка, аптечка, чемодан. Пункты — обычные дела с listId; у списка и у каждого пункта может быть своё напоминание.
 */
export type TaskKind = 'task' | 'alarm' | 'call' | 'message' | 'note' | 'list';

/** Where a prepared message goes. 'share' = any app via the iOS share sheet (Telegram, Instagram…). */
export type Channel = 'sms' | 'whatsapp' | 'share';

/** One thing to do. With a goal it is a step toward it; without one it is a sphere chore. */
export interface Task {
  id: string;
  sphereId: string;
  goalId: string | null;
  title: string;
  /** Details: dosage, links, what exactly to buy… Shown under the title. */
  note: string;
  priority: Priority;
  kind: TaskKind;
  /** For kind = 'call' and 'message'. */
  phone: string | null;
  /** For kind = 'message': the prepared text and where to send it. */
  message: string;
  channel: Channel;
  /** Photo ids (stored separately, see services/photos). */
  photos: string[];
  /** A point of a checklist: the list's id. */
  listId: string | null;
  /** Warn ahead of the date: "тревога за 2 недели до срока". */
  warn: { n: number; u: 'd' | 'w' | 'm' } | null;
  /** How many times a one-off task was moved to another day. Shown as «перенесено». */
  moved: number;
  /** First / next date it is due. Null = "someday", no date. */
  date: ISODate | null;
  /** Reminder times on that day. Several times = "every 2 hours" style reminders. */
  times: HHMM[];
  repeat: Repeat | null;
  /** One-off tasks: done flag. Repeating tasks keep `date` as the anchor and log done days in doneLog. */
  done: boolean;
  doneLog: ISODate[];
  createdAt: ISODate;
}

export interface Settings {
  morningOn: boolean;
  morningTime: HHMM;
  eveningOn: boolean;
  eveningTime: HHMM;
  nudgesOn: boolean;
}

export interface AppData {
  version: 1;
  spheres: Sphere[];
  goals: Goal[];
  tasks: Task[];
  settings: Settings;
  /** Balance wheel scores 0–10. */
  wheel: Record<WheelKey, number>;
  /** Scores saved per week (Monday), to see how the wheel changes. */
  wheelHistory: { week: ISODate; scores: Record<WheelKey, number> }[];
  /** What was already sent to Apple Reminders (web version), so nothing is sent twice. */
  reminderKeys: string[];
  /** Which default folders were already added, so deleted ones do not come back. */
  seed: number;
}
