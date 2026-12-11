/** Ready lists to start from; every point can be edited or deleted. */
export const LIST_TEMPLATES: { title: string; emoji: string; points: string[] }[] = [
  { title: 'Косметичка', emoji: '💄', points: ['Очищение', 'Тоник', 'Сыворотка', 'Крем для лица', 'SPF', 'Крем для глаз', 'Бальзам для губ', 'Щётка и паста', 'Патчи'] },
  { title: 'Аптечка', emoji: '💊', points: ['Обезболивающее', 'Жаропонижающее', 'От аллергии', 'Для желудка', 'Пластыри', 'Антисептик', 'Термометр', 'Мои витамины'] },
  { title: 'Чемодан', emoji: '🧳', points: ['Паспорт и билеты', 'Страховка', 'Зарядки и переходник', 'Бельё', 'Пижама', 'Купальник', 'Обувь', 'Очки'] },
  { title: 'Покупки', emoji: '🛒', points: [] },
  { title: 'Пустой список', emoji: '📋', points: [] },
];
