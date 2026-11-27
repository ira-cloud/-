import type { WheelKey } from './types';

/** Balance wheel from pult-planerok «Личное»: 4 blocks × 3 spheres. */
export const BLOCKS = [
  { name: 'Я: тело, ресурс и развитие', color: '#d9822b', soft: '#fbe6cf' },
  { name: 'Работа, бизнес и реализация', color: '#3c8f4c', soft: '#d8eed8' },
  { name: 'Финансы и капитал', color: '#3473c9', soft: '#d8e6f8' },
  { name: 'Окружение, любовь и семья', color: '#c9405f', soft: '#f8d9e1' },
];

export const WHEEL: { key: WheelKey; block: number; name: string; short: string }[] = [
  { key: 'health', block: 0, name: 'Здоровье и тело', short: 'Здоровье' },
  { key: 'rest', block: 0, name: 'Отдых и перезагрузка', short: 'Отдых' },
  { key: 'spirit', block: 0, name: 'Дух и рост', short: 'Рост' },
  { key: 'goals', block: 1, name: 'Цели и стратегия', short: 'Цели' },
  { key: 'partners', block: 1, name: 'Партнёры и проекты', short: 'Партнёры' },
  { key: 'learn', block: 1, name: 'Обучение в деле', short: 'Обучение' },
  { key: 'budget', block: 2, name: 'Бюджет и учёт', short: 'Бюджет' },
  { key: 'savings', block: 2, name: 'Накопления и безопасность', short: 'Накопления' },
  { key: 'invest', block: 2, name: 'Инвестиции и капитал', short: 'Инвестиции' },
  { key: 'love', block: 3, name: 'Любовь и партнёрство', short: 'Любовь' },
  { key: 'family', block: 3, name: 'Семья и дом', short: 'Семья' },
  { key: 'friends', block: 3, name: 'Друзья и среда', short: 'Друзья' },
];

export const DEFAULT_WHEEL: Record<WheelKey, number> = {
  health: 5, rest: 5, spirit: 5, goals: 5, partners: 5, learn: 5,
  budget: 5, savings: 5, invest: 5, love: 5, family: 5, friends: 5,
};

export const wheelAvg = (w: Record<WheelKey, number>) => WHEEL.reduce((a, s) => a + (w[s.key] ?? 0), 0) / WHEEL.length;
