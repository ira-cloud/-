jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import { emptyData } from '../model/defaults';
import type { AppData, Goal, Task } from '../model/types';
import { addMonths, toISO } from './dates';
import { agenda, nextStep, sections } from './agenda';
import { nextAfter, occurrences, repeatLabel } from './recurrence';
import { planNotifications } from './schedule';
import { buildSnapshot } from './widget';
import { addTask, applyWidgetMarks, moveTask, toggleDone } from '../store/actions';

const goal = (p: Partial<Goal> = {}): Goal => ({
  id: 'g1',
  sphereId: 'instagram',
  title: 'Запустить Инстаграм',
  note: '',
  start: null,
  measure: null,
  photos: [],
  deadline: null,
  pinned: true,
  nudgeDays: null,
  createdAt: '2026-11-20',
  doneAt: null,
  ...p,
});

const task = (p: Partial<Task> = {}): Task => ({
  id: 't1',
  sphereId: 'instagram',
  goalId: 'g1',
  title: 'Снять 3 рилса',
  note: '',
  priority: 'normal',
  kind: 'task',
  phone: null,
  message: '',
  channel: 'sms',
  warn: null,
  photos: [],
  listId: null,
  moved: 0,
  date: '2026-11-26',
  times: [],
  repeat: null,
  done: false,
  doneLog: [],
  createdAt: '2026-11-20',
  ...p,
});

const data = (goals: Goal[], tasks: Task[], settings: Partial<AppData['settings']> = {}): AppData => {
  const d = emptyData();
  return { ...d, goals, tasks, settings: { ...d.settings, ...settings } };
};

// Thursday 26 Nov 2026, 07:00 local
const NOW = new Date(2026, 10, 26, 7, 0);

describe('recurrence', () => {
  it('daily, weekly, every 2 weeks on weekdays', () => {
    expect(occurrences({ n: 1, u: 'd' }, '2026-11-24', '2026-11-26', '2026-11-28')).toEqual(['2026-11-26', '2026-11-27', '2026-11-28']);
    expect(occurrences({ n: 1, u: 'w' }, '2026-11-02', '2026-11-20', '2026-12-10')).toEqual(['2026-11-23', '2026-11-30', '2026-12-07']);
    // every 2 weeks on Mon(1) and Wed(3), anchored on Mon 23 Nov
    expect(occurrences({ n: 2, u: 'w', weekdays: [1, 3] }, '2026-11-23', '2026-11-23', '2026-12-09')).toEqual([
      '2026-11-23',
      '2026-11-25',
      '2026-12-07',
      '2026-12-09',
    ]);
  });

  it('monthly on the 31st keeps the last day and does not drift', () => {
    expect(occurrences({ n: 1, u: 'm' }, '2026-01-31', '2026-01-01', '2026-04-30')).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
  });

  it('next after', () => {
    expect(nextAfter({ n: 3, u: 'd' }, '2026-11-20', '2026-11-26')).toBe('2026-11-29');
    expect(nextAfter({ n: 1, u: 'y' }, '2025-03-08', '2026-11-26')).toBe('2027-03-08');
  });

  it('labels', () => {
    expect(repeatLabel({ n: 1, u: 'd' })).toBe('каждый день');
    expect(repeatLabel({ n: 1, u: 'w' })).toBe('каждую неделю');
    expect(repeatLabel({ n: 2, u: 'w', weekdays: [3, 1] })).toBe('каждые 2 нед.: пн, ср');
  });
});

describe('agenda', () => {
  it('rolls an overdue one-off onto today only, repeating tasks per day', () => {
    const d = data([goal()], [task({ date: '2026-11-24' }), task({ id: 't2', title: 'Вода', goalId: null, sphereId: 'health', repeat: { n: 1, u: 'd' }, date: '2026-11-01' })]);
    const today = agenda(d, '2026-11-26', '2026-11-26');
    expect(today.map((x) => [x.task.title, x.overdue])).toEqual([
      ['Вода', false],
      ['Снять 3 рилса', true],
    ]);
    expect(agenda(d, '2026-11-27', '2026-11-26').map((x) => x.task.title)).toEqual(['Вода']);
  });

  it('hides tasks of finished goals', () => {
    const d = data([goal({ doneAt: '2026-11-25' })], [task()]);
    expect(agenda(d, '2026-11-26', '2026-11-26')).toEqual([]);
  });

  it('done toggling logs the day', () => {
    let d = data([goal()], [task({ repeat: { n: 1, u: 'd' }, date: '2026-11-01' })]);
    d = toggleDone(d, 't1', '2026-11-26');
    expect(d.tasks[0].doneLog).toEqual(['2026-11-26']);
    expect(agenda(d, '2026-11-26', '2026-11-26')[0].done).toBe(true);
    expect(agenda(d, '2026-11-27', '2026-11-26')[0].done).toBe(false);
    d = toggleDone(d, 't1', '2026-11-26');
    expect(d.tasks[0].doneLog).toEqual([]);
  });

  it('next step is the soonest undone one', () => {
    const d = data([goal()], [task({ id: 'a', title: 'Позже', date: '2026-12-10' }), task({ id: 'b', title: 'Скоро', date: '2026-11-28' }), task({ id: 'c', title: 'Готово', date: '2026-11-25', done: true })]);
    expect(nextStep(d, 'g1', '2026-11-26')?.title).toBe('Скоро');
  });
});

describe('planNotifications', () => {
  it('rings tasks at their times, skips past times and done days', () => {
    const d = data(
      [goal()],
      [
        task({ times: ['06:00', '18:00'] }), // 06:00 already passed
        task({ id: 'w', title: 'Вода', goalId: null, sphereId: 'health', repeat: { n: 1, u: 'd' }, date: '2026-11-01', times: ['12:00'], doneLog: ['2026-11-27'] }),
      ],
      { morningOn: false, eveningOn: false },
    );
    const plan = planNotifications(d, NOW, { days: 3 });
    expect(plan.map((n) => n.id)).toEqual(['task:w:2026-11-26:12:00', 'task:t1:2026-11-26:18:00', 'task:w:2026-11-28:12:00']);
    expect(plan[1].title).toBe('📸 Снять 3 рилса');
    expect(plan[1].body).toBe('Шаг к цели «Запустить Инстаграм»');
  });

  it('morning digest lists the day, evening only when something is open', () => {
    const d = data([goal({ deadline: '2026-11-26' })], [task({ times: ['10:00'] })]);
    const plan = planNotifications(d, NOW, { days: 2 });
    const morning = plan.find((n) => n.id === 'morning:2026-11-26')!;
    expect(morning.title).toBe('Доброе утро! На сегодня дел: 1');
    expect(morning.body).toContain('Сегодня срок: Запустить Инстаграм.');
    expect(morning.body).toContain('10:00 Снять 3 рилса');
    expect(plan.some((n) => n.id === 'evening:2026-11-26')).toBe(true);
    // tomorrow nothing is open: free-day morning, no evening
    expect(plan.find((n) => n.id === 'morning:2026-11-27')!.body).toContain('Свободный день');
    expect(plan.some((n) => n.id === 'evening:2026-11-27')).toBe(false);
  });

  it('nudges an idle goal and repeats the nudge every N days', () => {
    const d = data([goal({ nudgeDays: 3, createdAt: '2026-11-10' })], [task({ date: null, doneLog: [] })], { eveningOn: false });
    const nudges = planNotifications(d, NOW, { days: 7 }).filter((n) => n.kind === 'nudge');
    expect(nudges.map((n) => n.id)).toEqual(['nudge:g1:2026-11-26', 'nudge:g1:2026-11-29', 'nudge:g1:2026-12-02']);
    expect(nudges[0].date).toEqual(new Date(2026, 10, 26, 8, 45));
    expect(nudges[0].body).toContain('16 дн.');
  });

  it('recent activity postpones the nudge', () => {
    const d = data([goal({ nudgeDays: 5 })], [task({ done: true, doneLog: ['2026-11-25'] })]);
    const nudges = planNotifications(d, NOW, { days: 7 }).filter((n) => n.kind === 'nudge');
    expect(nudges.map((n) => n.id)).toEqual(['nudge:g1:2026-11-30']);
  });

  it('warns a week and a day before a deadline', () => {
    const d = data([goal({ deadline: '2026-12-03' })], []);
    const ids = planNotifications(d, NOW, { days: 14 }).filter((n) => n.kind === 'deadline').map((n) => n.id);
    expect(ids).toEqual(['deadline:g1:7', 'deadline:g1:1', 'deadline:g1:0']);
  });

  it('caps the plan for the iOS 64 limit, soonest first', () => {
    let d = data([], []);
    for (let i = 0; i < 10; i++) {
      d = addTask(d, { sphereId: 'health', goalId: null, title: `Вода ${i}`, date: '2026-11-01', times: ['09:00', '11:00', '13:00'], repeat: { n: 1, u: 'd' } }, '2026-11-01');
    }
    const plan = planNotifications(d, NOW, { days: 7, max: 60 });
    expect(plan).toHaveLength(60);
    for (let i = 1; i < plan.length; i++) expect(plan[i].date.getTime()).toBeGreaterThanOrEqual(plan[i - 1].date.getTime());
  });
});

describe('widget snapshot', () => {
  it('pins goals as stickies with progress and next step, and has 7 days of tasks', () => {
    const d = data([goal({ note: 'Каждый день по шагу' }), goal({ id: 'g2', pinned: false, title: 'Скрытая' })], [task(), task({ id: 't2', title: 'Шапка профиля', done: true, doneLog: ['2026-11-26'] })]);
    const s = buildSnapshot(d, toISO(NOW), NOW);
    expect(s.stickies).toHaveLength(1);
    expect(s.stickies[0]).toMatchObject({ title: 'Запустить Инстаграм', note: 'Каждый день по шагу', emoji: '📸', next: 'Снять 3 рилса', done: 1, total: 2 });
    expect(s.days).toHaveLength(7);
    expect(s.days[0].items.map((x) => [x.title, x.done])).toEqual([
      ['Снять 3 рилса', false],
      ['Шапка профиля', true],
    ]);
  });
});

describe('important / secondary / alarm / call', () => {
  it('sorts by priority and splits into widget sections, moved tasks are flagged', () => {
    let d = data(
      [goal()],
      [
        task({ id: 'a', title: 'Купить селен', priority: 'low', goalId: null, sphereId: 'health' }),
        task({ id: 'b', title: 'Позвонить врачу', priority: 'high', goalId: null, sphereId: 'health', times: ['15:00'] }),
        task({ id: 'c', title: 'Снять рилс', times: ['10:00'] }),
        task({ id: 'e', title: 'Йога', done: true, doneLog: ['2026-11-26'] }),
      ],
    );
    d = moveTask(d, 'c', '2026-11-26');
    const items = agenda(d, '2026-11-26', '2026-11-26');
    expect(items.map((x) => x.task.title)).toEqual(['Позвонить врачу', 'Снять рилс', 'Купить селен', 'Йога']);
    expect(items[1].moved).toBe(true);
    expect(sections(items).map((s) => [s.key, s.items.length])).toEqual([
      ['high', 1],
      ['normal', 1],
      ['low', 1],
      ['done', 1],
    ]);
  });

  it('an alarm rings three times and is urgent; a call carries the phone', () => {
    const d = data(
      [],
      [
        task({ id: 'al', goalId: null, sphereId: 'health', title: 'Таблетки', kind: 'alarm', times: ['09:00'] }),
        task({ id: 'cl', goalId: null, sphereId: 'people', title: 'Маме', kind: 'call', phone: '+49 151 000000', times: ['18:00'] }),
      ],
      { morningOn: false, eveningOn: false },
    );
    const plan = planNotifications(d, NOW, { days: 1 });
    expect(plan.map((n) => n.id)).toEqual(['task:al:2026-11-26:09:00', 'task:al:2026-11-26:09:00+5', 'task:al:2026-11-26:09:00+10', 'task:cl:2026-11-26:18:00']);
    expect(plan[0]).toMatchObject({ title: '⏰ Таблетки', urgent: true });
    expect(plan[3].title).toBe('📞 Позвонить: Маме');
    expect(plan[3].ref.phone).toBe('+49 151 000000');
    expect(plan[3].body).toContain('+49 151 000000');
  });

  it('applies checkmarks made in the widget once', () => {
    let d = data([], [task({ goalId: null }), task({ id: 'r', goalId: null, repeat: { n: 1, u: 'd' }, date: '2026-11-01' })]);
    const marks = [
      { id: 't1', day: '2026-11-26', done: true },
      { id: 'r', day: '2026-11-26', done: true },
      { id: 'gone', day: '2026-11-26', done: true },
    ];
    d = applyWidgetMarks(d, marks);
    d = applyWidgetMarks(d, marks); // replay does not flip back
    expect(d.tasks[0].done).toBe(true);
    expect(d.tasks[1].doneLog).toEqual(['2026-11-26']);
  });

  it('widget items carry what the big widget shows', () => {
    const d = data([goal()], [task({ priority: 'high', kind: 'call', phone: '123', note: 'Спросить про анализы\nи ещё', times: ['09:00', '11:00', '13:00', '15:00'] })]);
    const item = buildSnapshot(d, '2026-11-26', NOW).days[0].items[0];
    expect(item).toMatchObject({ id: 't1', priority: 'high', kind: 'call', phone: '123', note: 'Спросить про анализы', times: '09:00 и ещё 3', goal: 'Запустить Инстаграм' });
  });
});

describe('prepared messages', () => {
  it('reminds with the text and asks to open the composer on tap', () => {
    const d = data(
      [],
      [task({ id: 'm', goalId: null, sphereId: 'people', title: 'Поздравить маму', kind: 'message', phone: '+49 151', message: 'Мамочка, с днём рождения!', channel: 'sms', times: ['09:00'] })],
      { morningOn: false, eveningOn: false },
    );
    const [n] = planNotifications(d, NOW, { days: 1 });
    expect(n.title).toBe('✉️ Написать: Поздравить маму');
    expect(n.body).toContain('«Мамочка, с днём рождения!»');
    expect(n.ref).toMatchObject({ taskId: 'm', send: true });
    expect(n.urgent).toBe(true);
    const item = buildSnapshot(d, '2026-11-26', NOW).days[0].items[0];
    expect(item).toMatchObject({ kind: 'message', message: 'Мамочка, с днём рождения!' });
  });

  it('fills templates with the name, or starts with a capital without one', () => {
    const { fillTemplate, MESSAGE_TEMPLATES } = require('../model/templates');
    const bday = MESSAGE_TEMPLATES[0].text;
    expect(fillTemplate(bday, 'Мамочка')).toMatch(/^Мамочка, с днём рождения!/);
    expect(fillTemplate(bday, '')).toMatch(/^С днём рождения!/);
  });
});

describe('pult «Личное» features', () => {
  const { goalPath, weekBalance, mondayOf } = require('./progress');
  const { setWheel, logMeasure } = require('../store/actions');

  it('season months and weekend shift', () => {
    // monthly peel only Nov–Feb, anchored 2 Oct
    expect(occurrences({ n: 1, u: 'm', season: [10, 11, 0, 1] }, '2026-10-02', '2026-10-01', '2027-04-30')).toEqual([
      '2026-11-02',
      '2026-12-02',
      '2027-01-02',
      '2027-02-02',
    ]);
    // weekly on Wednesdays moved to the weekend
    expect(occurrences({ n: 1, u: 'w', weekend: true }, '2026-11-25', '2026-11-25', '2026-12-08')).toEqual(['2026-11-28', '2026-12-05']);
  });

  it('«от последнего раза»: rolls over until done, then counts from the done day', () => {
    let d = data([], [task({ id: 'p', goalId: null, sphereId: 'beauty', title: 'Педикюр', date: '2026-11-20', repeat: { n: 3, u: 'm', fromDone: true } })]);
    const today = '2026-11-26';
    expect(agenda(d, today, today).map((x) => [x.task.title, x.overdue])).toEqual([['Педикюр', true]]);
    expect(agenda(d, '2026-11-27', today)).toEqual([]);
    d = toggleDone(d, 'p', today);
    expect(agenda(d, today, today)[0].done).toBe(true);
    expect(agenda(d, '2027-02-26', today).map((x) => x.task.title)).toEqual(['Педикюр']);
    expect(agenda(d, '2026-12-26', today)).toEqual([]);
    expect(repeatLabel({ n: 3, u: 'm', fromDone: true })).toBe('каждые 3 мес. (от последнего раза)');
  });

  it('warns N weeks before the date', () => {
    const d = data([], [task({ id: 'z', goalId: null, sphereId: 'health', title: 'Чистка зубов', date: '2026-12-10', warn: { n: 2, u: 'w' } })], {
      morningOn: true,
      eveningOn: false,
    });
    const warn = planNotifications(d, NOW, { days: 7 }).find((n) => n.id.startsWith('warn:'))!;
    expect(warn.title).toBe('⚠️ Через 2 нед.: Чистка зубов');
    expect(warn.date).toEqual(new Date(2026, 10, 26, 9, 0));
  });

  it('goal path with numbers: point A → B, plan, status and forecast', () => {
    let d = data(
      [goal({ start: '2026-10-01', deadline: '2027-03-31', measure: { start: 5000, target: 20000, unit: 'подписчиков', log: [] } })],
      [],
    );
    d = logMeasure(d, 'g1', 8000, '2026-11-01');
    d = logMeasure(d, 'g1', 9500, '2026-11-26');
    const p = goalPath(d, d.goals[0], '2026-11-26');
    expect(p.pct).toBe(30);
    expect(p.plan).toBe(31);
    expect(p.status).toBe('ok');
    expect(p.nowLabel).toMatch(/^9\s500 подписчиков$/);
    expect(p.fact.map((f: { pct: number }) => f.pct)).toEqual([0, 20, 30]);
    expect(p.forecast).toBe('2027-04-06'); // 56 days for 30% → 187 days for 100%
  });

  it('goal path by steps when there are no numbers', () => {
    const d = data(
      [goal({ start: '2026-11-01', deadline: '2026-12-01' })],
      [task({ id: 'a', done: true, doneLog: ['2026-11-10'] }), task({ id: 'b', date: '2026-11-28' }), task({ id: 'c', date: '2026-11-30' }), task({ id: 'd', date: '2026-12-01' })],
    );
    const p = goalPath(d, d.goals[0], '2026-11-26');
    expect(p).toMatchObject({ pct: 25, plan: 83, status: 'late', nowLabel: '1 из 4', bLabel: '4 шага' });
    expect(p.marks.map((m: { done: boolean }) => m.done)).toEqual([true, false, false, false]);
  });

  it('wheel scores and week balance', () => {
    let d = data([], [task({ goalId: null, sphereId: 'instagram' }), task({ id: 't2', goalId: null, sphereId: 'instagram', date: '2026-11-27' }), task({ id: 't3', goalId: null, sphereId: 'design', date: '2026-11-28' }), task({ id: 't4', goalId: null, sphereId: 'health', date: '2026-11-29' })]);
    d = setWheel(d, 'friends', 3, '2026-11-23');
    d = setWheel(d, 'friends', 2, '2026-11-23');
    expect(d.wheel.friends).toBe(2);
    expect(d.wheelHistory).toHaveLength(1);
    expect(mondayOf('2026-11-26')).toBe('2026-11-23');
    const b = weekBalance(d, '2026-11-23', '2026-11-26');
    expect(b.blocks.map((x: { n: number }) => x.n)).toEqual([1, 3, 0, 0]);
    expect(b.skew).toEqual({ name: 'Работа, бизнес и реализация', share: 75 });
    expect(b.low.map((x: { key: string }) => x.key)).toEqual(['friends']);
  });
});

describe('widget data for the new widgets', () => {
  it('has goal paths for pinned goals and the wheel', () => {
    const d = data([goal({ start: '2026-11-01', deadline: '2026-12-31', measure: { start: 0, target: 10, unit: 'кг', log: [{ date: '2026-11-20', value: 3 }] } })], []);
    const s = buildSnapshot(d, '2026-11-26', NOW);
    expect(s.paths[0]).toMatchObject({ title: 'Запустить Инстаграм', pct: 30, hasPlan: true, nowLabel: '3 кг', end: '2026-12-31' });
    expect(s.wheel.spheres).toHaveLength(12);
    expect(s.wheel.spheres[0]).toMatchObject({ short: 'Здоровье', score: 5, color: '#d9822b' });
  });
});

describe('Apple Reminders export (web version)', () => {
  const { remindersToSend, remindersPayload, markSent } = require('./reminders');

  it('sends open tasks with a time once, marks important and timeless ones get the morning time', () => {
    let d = data(
      [goal()],
      [
        task({ priority: 'high', times: ['10:00', '15:00'], note: 'Тема: уход' }),
        task({ id: 'w', goalId: null, sphereId: 'health', title: 'Вода', repeat: { n: 1, u: 'd' }, date: '2026-11-01' }),
        task({ id: 'x', goalId: null, title: 'Сделано', done: true, doneLog: ['2026-11-26'] }),
      ],
    );
    const items = remindersToSend(d, '2026-11-26', 2);
    expect(items.map((i: { title: string; due: string }) => [i.title, i.due])).toEqual([
      ['🔥 📸 Снять 3 рилса', '2026-11-26 10:00'],
      ['💚 Вода', '2026-11-26 08:30'],
      ['💚 Вода', '2026-11-27 08:30'],
    ]);
    expect(items[0].notes).toBe('Тема: уход\nЕщё в 15:00\nЦель: Запустить Инстаграм');
    expect(items[0].list).toBe('Инстаграм');
    expect(JSON.parse(remindersPayload(items)).items[0]).toEqual({ title: '🔥 📸 Снять 3 рилса', due: '2026-11-26 10:00', notes: items[0].notes, list: 'Инстаграм' });

    d = markSent(d, items.map((i: { key: string }) => i.key), '2026-11-26');
    expect(remindersToSend(d, '2026-11-26', 2)).toEqual([]);
    // a changed time goes out again
    d = { ...d, tasks: d.tasks.map((t) => (t.id === 't1' ? { ...t, times: ['11:00'] } : t)) };
    expect(remindersToSend(d, '2026-11-26', 2).map((i: { due: string }) => i.due)).toEqual(['2026-11-26 11:00']);
  });
});

describe('folders', () => {
  const { folders, dueLabel } = require('./folders');

  it('puts overdue and important-today on fire, sorts by urgency, undated last, done for a week', () => {
    const d = data(
      [goal()],
      [
        task({ id: 'late', title: 'Просрочено', date: '2026-11-20', priority: 'low' }),
        task({ id: 'hot', title: 'Важно сегодня', date: '2026-11-26', priority: 'high' }),
        task({ id: 'h2', title: 'Важно в пятницу', date: '2026-11-27', priority: 'high' }),
        task({ id: 'h3', title: 'Важно без даты', date: null, priority: 'high' }),
        task({ id: 'h1', title: 'Важно завтра утром', date: '2026-11-27', times: ['08:00'], priority: 'high' }),
        task({ id: 'n', title: 'Вода', goalId: null, sphereId: 'health', repeat: { n: 1, u: 'd' }, date: '2026-11-01', doneLog: ['2026-11-26'] }),
        task({ id: 'ok', title: 'Сделано вчера', done: true, doneLog: ['2026-11-25'] }),
        task({ id: 'old', title: 'Сделано давно', done: true, doneLog: ['2026-11-01'] }),
      ],
    );
    const f = folders(d, '2026-11-26', 'priority');
    const titles = (k: string) => f.find((x: { key: string }) => x.key === k).items.map((x: { task: { title: string } }) => x.task.title);
    expect(titles('fire')).toEqual(['Просрочено', 'Важно сегодня']);
    expect(titles('high')).toEqual(['Важно завтра утром', 'Важно в пятницу', 'Важно без даты']);
    expect(titles('normal')).toEqual(['Вода']); // done today → next is tomorrow
    expect(titles('done')).toEqual(['Сделано вчера']);
    const late = f[0].items[0];
    expect(dueLabel(late)).toBe('просрочено 6 дн.');
    expect(dueLabel(f.find((x: { key: string }) => x.key === 'normal').items[0])).toBe('завтра');
  });

  it('groups by spheres and goals too', () => {
    const d = data([goal()], [task(), task({ id: 'x', goalId: null, sphereId: 'health', title: 'Анализы' })]);
    const bySphere = folders(d, '2026-11-26', 'spheres');
    expect(bySphere.find((x: { key: string }) => x.key === 'health').items).toHaveLength(1);
    const byGoal = folders(d, '2026-11-26', 'goals');
    expect(byGoal.map((x: { title: string }) => x.title)).toEqual(['📸 Запустить Инстаграм', 'Без цели', 'Сделано']);
  });
});

describe('folders with subfolders', () => {
  const { migrate } = require('../store/persist');
  const tree = require('./tree');
  const { deleteSphere, newFolder } = require('../store/actions');

  it('turns old tabs into subfolders, moves their tasks, adds Документы/Бизнес/Путешествия once', () => {
    const old = {
      spheres: [{ id: 'health', name: 'Здоровье', emoji: '💚', color: '#43A047', order: 4, wheel: 'health', tabs: [{ id: 'tb1', name: 'Анализы' }] }],
      goals: [],
      tasks: [{ id: 't', sphereId: 'health', tabId: 'tb1', title: 'Кровь', date: null, times: [], repeat: null, done: false, doneLog: [], createdAt: '2026-11-01', goalId: null }],
    };
    const d = migrate(old);
    expect(d.spheres.find((s: { id: string }) => s.id === 'tb1')).toMatchObject({ name: 'Анализы', parentId: 'health' });
    expect(d.tasks[0].sphereId).toBe('tb1');
    expect(tree.folderPath(d, 'tb1')).toBe('Здоровье › Анализы');
    expect(tree.childrenOf(d, null).map((s: { name: string }) => s.name)).toEqual(['Документы', 'Бизнес', 'Путешествия', 'Здоровье']);
    expect(tree.childrenOf(d, 'docs').map((s: { name: string }) => s.name)).toEqual(['Паспорта и визы', 'Медицина', 'Финансы и налоги', 'Дом и договоры']);
    // deleting a default folder is not undone by the next load
    const again = migrate({ ...d, spheres: d.spheres.filter((s: { id: string; parentId: string | null }) => s.id !== 'travel' && s.parentId !== 'travel') });
    expect(again.spheres.some((s: { id: string }) => s.id === 'travel')).toBe(false);
  });

  it('subfolders: new, descendants, wheel inherited, no delete while not empty', () => {
    let d = data([], []);
    const r = newFolder(d, 'Клиенты VIP', 'biz-clients');
    d = r.data;
    expect(tree.folderPath(d, r.id)).toBe('Бизнес › Клиенты › Клиенты VIP');
    expect([...tree.withDescendants(d, 'biz')]).toEqual(expect.arrayContaining(['biz', 'biz-clients', r.id]));
    expect(tree.wheelOf(d, r.id)).toBe('partners');
    expect(deleteSphere(d, 'biz-clients')).toBe(d);
    expect(deleteSphere(d, r.id).spheres.some((s: { id: string }) => s.id === r.id)).toBe(false);
  });

  it('notes are kept, not done: no agenda, no urgency piles, but a heads-up before their date', () => {
    const d = data([], [task({ id: 'p', goalId: null, sphereId: 'docs-id', title: 'Паспорт', kind: 'note', date: '2026-12-20', warn: { n: 1, u: 'm' }, createdAt: '2026-11-26' })], { eveningOn: false });
    expect(agenda(d, '2026-12-20', '2026-11-26')).toEqual([]);
    const { folders: piles } = require('./folders');
    expect(piles(d, '2026-11-26', 'priority').every((f: { items: unknown[] }) => f.items.length === 0)).toBe(true);
    const warn = planNotifications(d, NOW, { days: 7 }).find((n) => n.id.startsWith('warn:'))!;
    expect(warn.title).toBe('⚠️ Через 1 мес.: Паспорт');
  });
});

describe('checklists', () => {
  const { addChecklist, addPoint, resetChecklist, deleteTask: del } = require('../store/actions');
  const { folders: piles } = require('./folders');

  it('a list with points: tick, untick all, delete together; undated ones stay out of the piles', () => {
    let d = data([], []);
    const r = addChecklist(d, 'travel-pack', 'Косметичка', ['Крем', 'SPF'], '2026-11-26');
    d = addPoint(r.data, r.id, 'Патчи', '2026-11-26');
    const points = d.tasks.filter((t) => t.listId === r.id);
    expect(points.map((t) => t.title)).toEqual(['Крем', 'SPF', 'Патчи']);
    expect(points.every((t) => t.sphereId === 'travel-pack')).toBe(true);
    d = toggleDone(d, points[0].id, '2026-11-26');
    d = toggleDone(d, points[1].id, '2026-11-26');
    expect(d.tasks.filter((t) => t.listId === r.id && t.done)).toHaveLength(2);
    d = resetChecklist(d, r.id);
    expect(d.tasks.filter((t) => t.listId === r.id && t.done)).toHaveLength(0);
    expect(piles(d, '2026-11-26', 'priority').every((f: { items: unknown[] }) => f.items.length === 0)).toBe(true);
    expect(del(d, r.id).tasks).toHaveLength(0);
  });

  it('a point with its own alarm rings and shows up on its day', () => {
    let d = data([], [], { morningOn: false, eveningOn: false });
    const r = addChecklist(d, 'travel-pack', 'Аптечка', ['Купить пластыри'], '2026-11-26');
    d = r.data;
    const p = d.tasks.find((t) => t.listId === r.id)!;
    d = { ...d, tasks: d.tasks.map((t) => (t.id === p.id ? { ...t, kind: 'alarm' as const, date: '2026-11-26', times: ['18:00'] } : t)) };
    expect(agenda(d, '2026-11-26', '2026-11-26').map((x) => x.task.title)).toEqual(['Купить пластыри']);
    expect(planNotifications(d, NOW, { days: 1 })[0].title).toBe('⏰ Купить пластыри');
  });
});
