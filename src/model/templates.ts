/** Ready-made texts for messages. {имя} is replaced with the recipient's name. */
export const MESSAGE_TEMPLATES: { label: string; text: string }[] = [
  { label: '🎂 День рождения', text: '{имя}, с днём рождения! Желаю здоровья, радости и чтобы всё задуманное получалось легко. Обнимаю!' },
  { label: '📅 Напомнить о встрече', text: '{имя}, добрый день! Напоминаю о нашей встрече сегодня. Всё в силе?' },
  { label: '✅ Подтвердить запись', text: 'Здравствуйте! Подтверждаю запись. Если что-то изменится, напишу заранее. Спасибо!' },
  { label: '🙏 Спасибо', text: '{имя}, спасибо большое за помощь! Очень ценю.' },
  { label: '💬 Как дела', text: '{имя}, привет! Давно не общались. Как ты? Как дела?' },
  { label: '📸 Анонс поста', text: 'Привет! У меня в Инстаграме вышел новый пост, буду рада, если заглянешь и напишешь, что думаешь 🤍' },
];

/** Fills {имя}; leaves the text as is when no name is given. */
export const fillTemplate = (text: string, name: string): string => {
  const s = text.replace(/\{имя\}/g, name.trim()).replace(/^[,\s]+/, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
};
