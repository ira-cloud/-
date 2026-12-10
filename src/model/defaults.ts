import type { AppData, Settings, Sphere } from './types';
import { DEFAULT_WHEEL } from './wheel';

export const DEFAULT_SPHERES: Sphere[] = [
  { id: 'instagram', name: 'Инстаграм', emoji: '📸', color: '#E1306C', order: 0, wheel: 'partners', parentId: null },
  { id: 'house', name: 'Дом: проектирование', emoji: '🏡', color: '#8D6E63', order: 1, wheel: 'family', parentId: null },
  { id: 'chores', name: 'Домашние дела', emoji: '🧺', color: '#78909C', order: 2, wheel: 'family', parentId: null },
  { id: 'design', name: 'Дизайн', emoji: '🎨', color: '#7E57C2', order: 3, wheel: 'partners', parentId: null },
  { id: 'health', name: 'Здоровье', emoji: '💚', color: '#43A047', order: 4, wheel: 'health', parentId: null },
  { id: 'beauty', name: 'Косметология', emoji: '✨', color: '#EC8FB5', order: 5, wheel: 'health', parentId: null },
  { id: 'rest', name: 'Отдых', emoji: '🌿', color: '#26A69A', order: 6, wheel: 'rest', parentId: null },
  { id: 'study', name: 'Обучение', emoji: '📚', color: '#1E88E5', order: 7, wheel: 'learn', parentId: null },
  { id: 'spirit', name: 'Духовность', emoji: '🕊️', color: '#F4B400', order: 8, wheel: 'spirit', parentId: null },
  { id: 'money', name: 'Финансы', emoji: '💰', color: '#5D8A3A', order: 9, wheel: 'budget', parentId: null },
  { id: 'people', name: 'Семья и близкие', emoji: '🤍', color: '#D9776B', order: 10, wheel: 'friends', parentId: null },
];

/** Folders added in version 2: documents, business, travel, each with subfolders. */
const sub = (id: string, parentId: string, name: string, emoji: string, color: string, order: number): Sphere => ({ id, name, emoji, color, order, wheel: null, parentId });
export const SEED2_SPHERES: Sphere[] = [
  { id: 'docs', name: 'Документы', emoji: '📄', color: '#5C6BC0', order: -3, wheel: 'budget', parentId: null },
  sub('docs-id', 'docs', 'Паспорта и визы', '🛂', '#5C6BC0', 0),
  sub('docs-med', 'docs', 'Медицина', '🩺', '#5C6BC0', 1),
  sub('docs-money', 'docs', 'Финансы и налоги', '🧾', '#5C6BC0', 2),
  sub('docs-home', 'docs', 'Дом и договоры', '🏠', '#5C6BC0', 3),
  { id: 'biz', name: 'Бизнес', emoji: '💼', color: '#2E7D6B', order: -2, wheel: 'partners', parentId: null },
  sub('biz-clients', 'biz', 'Клиенты', '🤝', '#2E7D6B', 0),
  sub('biz-money', 'biz', 'Финансы', '📊', '#2E7D6B', 1),
  sub('biz-marketing', 'biz', 'Маркетинг', '📣', '#2E7D6B', 2),
  sub('biz-ideas', 'biz', 'Идеи', '💡', '#2E7D6B', 3),
  { id: 'travel', name: 'Путешествия', emoji: '✈️', color: '#0097A7', order: -1, wheel: 'rest', parentId: null },
  sub('travel-ideas', 'travel', 'Идеи поездок', '🗺️', '#0097A7', 0),
  sub('travel-pack', 'travel', 'Сборы', '🧳', '#0097A7', 1),
  sub('travel-book', 'travel', 'Билеты и брони', '🎫', '#0097A7', 2),
];
export const SEED = 2;

export const DEFAULT_SETTINGS: Settings = {
  morningOn: true,
  morningTime: '08:30',
  eveningOn: true,
  eveningTime: '21:00',
  nudgesOn: true,
};

export const emptyData = (): AppData => ({
  version: 1,
  spheres: [...DEFAULT_SPHERES, ...SEED2_SPHERES].map((s) => ({ ...s })),
  goals: [],
  tasks: [],
  settings: { ...DEFAULT_SETTINGS },
  wheel: { ...DEFAULT_WHEEL },
  wheelHistory: [],
  reminderKeys: [],
  seed: SEED,
});

/** Sticky-note colors for the widget and cards. */
export const STICKY_COLORS = ['#FFF3A3', '#FFD6E0', '#D4F5D9', '#D6E9FF', '#EADCFF', '#FFE2C2'];
