/** Dates are local calendar days as "YYYY-MM-DD"; times are local "HH:MM". */
export type ISODate = string;
export type HHMM = string;

/** A life area: Инстаграм, Дом, Здоровье… */
export interface Sphere {
  id: string;
  name: string;
  emoji: string;
  color: string;
  order: number;
}

/** A goal inside a sphere. Pinned goals are the "stickies" on the home-screen widget. */
export interface Goal {
  id: string;
  sphereId: string;
  title: string;
  /** Why it matters / the sticky text that stays in sight. */
  note: string;
  deadline: ISODate | null;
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
}

/** Важное / обычное / второстепенное. */
export type Priority = 'high' | 'normal' | 'low';

/**
 * task  — обычное дело;
 * alarm — «будильник»: звенит громко (time-sensitive), повторяет через 5 и 10 минут, пока не отмечено;
 * call  — «позвонить»: в уведомлении и виджете есть номер, нажатие открывает звонок.
 * message — «написать»: текст готов заранее; в нужное время напоминание, нажатие открывает SMS / WhatsApp с этим текстом.
 */
export type TaskKind = 'task' | 'alarm' | 'call' | 'message';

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
}
