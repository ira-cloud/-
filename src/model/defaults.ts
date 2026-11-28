import type { AppData, Settings, Sphere } from './types';
import { DEFAULT_WHEEL } from './wheel';

export const DEFAULT_SPHERES: Sphere[] = [
  { id: 'instagram', name: 'Инстаграм', emoji: '📸', color: '#E1306C', order: 0, wheel: 'partners', tabs: [] },
  { id: 'house', name: 'Дом: проектирование', emoji: '🏡', color: '#8D6E63', order: 1, wheel: 'family', tabs: [] },
  { id: 'chores', name: 'Домашние дела', emoji: '🧺', color: '#78909C', order: 2, wheel: 'family', tabs: [] },
  { id: 'design', name: 'Дизайн', emoji: '🎨', color: '#7E57C2', order: 3, wheel: 'partners', tabs: [] },
  { id: 'health', name: 'Здоровье', emoji: '💚', color: '#43A047', order: 4, wheel: 'health', tabs: [] },
  { id: 'beauty', name: 'Косметология', emoji: '✨', color: '#EC8FB5', order: 5, wheel: 'health', tabs: [] },
  { id: 'rest', name: 'Отдых', emoji: '🌿', color: '#26A69A', order: 6, wheel: 'rest', tabs: [] },
  { id: 'study', name: 'Обучение', emoji: '📚', color: '#1E88E5', order: 7, wheel: 'learn', tabs: [] },
  { id: 'spirit', name: 'Духовность', emoji: '🕊️', color: '#F4B400', order: 8, wheel: 'spirit', tabs: [] },
  { id: 'money', name: 'Финансы', emoji: '💰', color: '#5D8A3A', order: 9, wheel: 'budget', tabs: [] },
  { id: 'people', name: 'Семья и близкие', emoji: '🤍', color: '#D9776B', order: 10, wheel: 'friends', tabs: [] },
];

export const DEFAULT_SETTINGS: Settings = {
  morningOn: true,
  morningTime: '08:30',
  eveningOn: true,
  eveningTime: '21:00',
  nudgesOn: true,
};

export const emptyData = (): AppData => ({
  version: 1,
  spheres: DEFAULT_SPHERES.map((s) => ({ ...s })),
  goals: [],
  tasks: [],
  settings: { ...DEFAULT_SETTINGS },
  wheel: { ...DEFAULT_WHEEL },
  wheelHistory: [],
  reminderKeys: [],
});

/** Sticky-note colors for the widget and cards. */
export const STICKY_COLORS = ['#FFF3A3', '#FFD6E0', '#D4F5D9', '#D6E9FF', '#EADCFF', '#FFE2C2'];
