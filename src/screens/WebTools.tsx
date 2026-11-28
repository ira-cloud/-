import React from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { markSent, remindersToSend, shortcutUrl } from '../engine/reminders';
import { migrate } from '../store/persist';
import { useStore } from '../store/Store';
import { notice } from '../ui/dialog';
import { Button, C, Card, T } from '../ui/kit';

const appUrl = () => (Platform.OS === 'web' ? window.location.origin + window.location.pathname : '');

/** Sends the next two weeks to Apple Reminders through the «СКР» shortcut. */
export function useReminders() {
  const { data, today, update } = useStore();
  const items = remindersToSend(data, today, 14, appUrl());
  const send = async () => {
    if (!items.length) return;
    try {
      await Linking.openURL(shortcutUrl(items));
      update((d) => markSent(d, items.map((i) => i.key), today));
    } catch {
      notice('Не открылось', 'Проверь, что в «Командах» есть команда с названием «СКР».');
    }
  };
  return { count: items.length, send };
}

export function SendToRemindersButton() {
  const { count, send } = useReminders();
  if (Platform.OS !== 'web' || !count) return null;
  return <Button title={`📲 В Напоминания iPhone · ${count}`} kind="ghost" onPress={send} style={{ marginBottom: 12 }} />;
}

const download = (name: string, text: string) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** Web-only settings: Apple Reminders, the shortcut recipe and backups. */
export function WebSettings() {
  const { data, today, update } = useStore();
  const { count, send } = useReminders();
  if (Platform.OS !== 'web') return null;

  const restore = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return;
      f.text().then((txt) => {
        try {
          const d = migrate(JSON.parse(txt));
          if (window.confirm(`Заменить данные копией? Целей: ${d.goals.length}, дел: ${d.tasks.length}.`)) update(() => d);
        } catch {
          notice('Не получилось', 'Это не файл копии СКР.');
        }
      });
    };
    input.click();
  };

  const step = (n: number, text: string) => (
    <View key={n} style={{ flexDirection: 'row', marginBottom: 6 }}>
      <Text style={[T.body, { width: 22, fontWeight: '700', color: C.accent }]}>{n}.</Text>
      <Text style={[T.body, { flex: 1, fontSize: 15, lineHeight: 21 }]}>{text}</Text>
    </View>
  );

  return (
    <>
      <Text style={[T.label, { marginBottom: 8 }]}>Напоминания iPhone</Text>
      <Card style={{ marginBottom: 20 }}>
        <Text style={[T.body, { marginBottom: 10, lineHeight: 22 }]}>
          СКР отправляет дела на 2 недели вперёд во встроенные «Напоминания». Они звенят в нужное время, а их большой виджет показывает список с галочками прямо на экране.
        </Text>
        <Button title={count ? `📲 Отправить в Напоминания · ${count}` : 'Всё уже в Напоминаниях ✓'} disabled={!count} onPress={send} />
        <Text style={[T.small, { marginTop: 8 }]}>
          Отправляются только новые и изменённые дела. Отметки в «Напоминаниях» в СКР не возвращаются: отметь там, где удобнее.
        </Text>
        {data.reminderKeys.length ? (
          <Text
            style={[T.small, { color: C.accent, marginTop: 8 }]}
            onPress={() => window.confirm('Отправить все дела заново? В «Напоминаниях» могут появиться повторы.') && update((d) => ({ ...d, reminderKeys: [] }))}
          >
            Отправить всё заново
          </Text>
        ) : null}
      </Card>

      <Text style={[T.label, { marginBottom: 8 }]}>Один раз: команда «СКР»</Text>
      <Card style={{ marginBottom: 20 }}>
        {[
          'В «Напоминаниях» создай список «СКР».',
          'Открой «Команды» → «+» вверху. Назови команду ровно «СКР».',
          'Добавь действие «Получить словарь из» и выбери «Ввод команды».',
          'Добавь «Получить значение словаря»: ключ items.',
          'Добавь «Повторять с каждым» (Repeat with Each).',
          'Внутри повтора 3 раза «Получить значение словаря» из «Объект повтора»: ключи title, due и notes. Нажми на каждое и переименуй результат: Название, Срок, Заметки.',
          'Внутри повтора добавь «Добавить новое напоминание»: текст — Название, список — СКР, «Напомнить» — в день и время: Срок, заметки — Заметки.',
          'Готово. Нажми в СКР «Отправить в Напоминания», разреши команде доступ к «Напоминаниям».',
          'На экране «Домой»: долгое нажатие → «Изменить» → «Добавить виджет» → «Напоминания», большой, список «СКР» или «Сегодня».',
        ].map((t, i) => step(i + 1, t))}
      </Card>

      <Text style={[T.label, { marginBottom: 8 }]}>Копия данных</Text>
      <Card style={{ marginBottom: 20 }}>
        <Text style={[T.body, { marginBottom: 10, lineHeight: 22 }]}>
          Всё хранится только в этом телефоне, внутри СКР. Раз в неделю сохраняй копию в «Файлы»: если очистить Safari, данные пропадут.
        </Text>
        <Button title="💾 Сохранить копию" onPress={() => download(`СКР-копия-${today}.json`, JSON.stringify(data))} style={{ marginBottom: 10 }} />
        <Button title="Восстановить из копии" kind="ghost" onPress={restore} />
      </Card>
    </>
  );
}
