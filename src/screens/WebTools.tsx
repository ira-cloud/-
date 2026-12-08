import React, { useSyncExternalStore } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { markSent, remindersPayload, remindersToSend, SHORTCUT_URL } from '../engine/reminders';
import { migrate } from '../store/persist';
import { getPhoto, putPhoto } from '../services/photos';
import { useStore } from '../store/Store';
import { notice } from '../ui/dialog';
import { Button, C, Card, T } from '../ui/kit';

const appUrl = () => (Platform.OS === 'web' ? window.location.origin + window.location.pathname : '');

/** The batch handed to the shortcut, waiting for "появились?" — shared by the Today button and Settings. */
let pending: string[] | null = null;
const listeners = new Set<() => void>();
const setPending = (v: string[] | null) => {
  pending = v;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const usePending = () => useSyncExternalStore(subscribe, () => pending);

/** Sends the next two weeks to Apple Reminders: JSON to the clipboard, then the «СКР» shortcut. */
export function useReminders() {
  const { data, today, update } = useStore();
  const items = remindersToSend(data, today, 14, appUrl());
  const waiting = usePending();
  const send = () => {
    if (!items.length) return;
    // must start right inside the tap, or Safari refuses the clipboard
    navigator.clipboard
      .writeText(remindersPayload(items))
      .then(() => {
        setPending(items.map((i) => i.key));
        return Linking.openURL(SHORTCUT_URL);
      })
      .catch(() => notice('Не получилось', 'Safari не дал скопировать дела. Попробуй ещё раз.'));
  };
  const confirm = (ok: boolean) => {
    if (ok && waiting) update((d) => markSent(d, waiting, today));
    setPending(null);
  };
  return { count: items.length, send, waiting: !!waiting, confirm };
}

/** "Появились в Напоминаниях?" after coming back from the shortcut. */
function ConfirmSent({ confirm }: { confirm: (ok: boolean) => void }) {
  return (
    <Card style={{ marginBottom: 12, borderColor: C.accent }}>
      <Text style={[T.body, { marginBottom: 10 }]}>Дела появились в «Напоминаниях»?</Text>
      <View style={{ flexDirection: 'row' }}>
        <Button title="Да ✓" onPress={() => confirm(true)} style={{ flex: 1, marginRight: 8 }} />
        <Button title="Нет" kind="ghost" onPress={() => confirm(false)} style={{ flex: 1 }} />
      </View>
      <Text style={[T.small, { marginTop: 8 }]}>«Нет» — ничего не отмечаю, можно отправить ещё раз, когда команда будет готова.</Text>
    </Card>
  );
}

export function SendToRemindersButton() {
  const { count, send, waiting, confirm } = useReminders();
  if (Platform.OS !== 'web') return null;
  if (waiting) return <ConfirmSent confirm={confirm} />;
  if (!count) return null;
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
  const { count, send, waiting, confirm } = useReminders();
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
          const raw = JSON.parse(txt);
          // a backup is { data, photos } since photos were added; older backups are the data itself
          const d = migrate(raw.data ?? raw);
          const photos: Record<string, string> = raw.photos ?? {};
          if (window.confirm(`Заменить данные копией? Целей: ${d.goals.length}, дел: ${d.tasks.length}, фото: ${Object.keys(photos).length}.`)) {
            Promise.all(Object.entries(photos).map(([id, url]) => putPhoto(id, url))).then(() => update(() => d));
          }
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
        {waiting ? (
          <ConfirmSent confirm={confirm} />
        ) : (
          <Button title={count ? `📲 Отправить в Напоминания · ${count}` : 'Всё уже в Напоминаниях ✓'} disabled={!count} onPress={send} />
        )}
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

      <Text style={[T.label, { marginBottom: 8 }]}>Один раз: быстрая команда «СКР»</Text>
      <Card style={{ marginBottom: 20 }}>
        {[
          'Открой «Напоминания» → внизу «Добавить список» → назови СКР.',
          'Открой «Быстрые команды» → «+» вверху справа. Нажми на название вверху → «Переименовать» → СКР.',
          'Внизу «Поиск»: напиши буфер → нажми «Получить буфер обмена».',
          'Поиск: словарь → «Получить словарь из». В нём само встанет «Буфер обмена».',
          'Поиск: значение → «Получить значение словаря». Нажми синее слово «Ключ» → напиши items.',
          'Поиск: повторить → «Повторить для каждого объекта». Появятся две строки: «Повторить для каждого объекта в Значение словаря» и «Конец повтора».',
          'ВАЖНО: новое действие всегда появляется в самом низу, ПОД «Конец повтора». Каждое следующее действие сразу перетаскивай вверх: зажми его пальцем и отпусти над строкой «Конец повтора». «Объект повтора» можно выбрать только внутри повтора.',
          '1) «Получить значение словаря» → перетащи внутрь → Ключ: title → последнее синее слово → «Объект повтора». Если откроется окно «Тип / Получить» — ничего не выбирай, закрой.',
          '2) «Задать переменную» → внутрь, под предыдущее → имя Название. Значение само: «Значение словаря».',
          '3) «Получить значение словаря» → внутрь → ключ due → «Объект повтора». 4) «Задать переменную» → имя Срок.',
          '5) «Получить значение словаря» → внутрь → ключ notes → «Объект повтора». 6) «Задать переменную» → имя Заметки.',
          '7) «Добавить новое напоминание» → внутрь, последним перед «Конец повтора». Текст: нажми на поле → кнопка «Название» над клавиатурой. Список: СКР. Стрелка «>» → «Напомнить» → «В день и время» → дата: «Срок». Заметки: «Заметки».',
          'Проверь: под «Конец повтора» не должно остаться ничего. Нажми «Готово». В СКР → «📲 В Напоминания iPhone», разреши доступ («Разрешить всегда»).',
          'Виджет: долгое нажатие на экран «Домой» → «Изменить» → «Добавить виджет» → «Напоминания» → самый большой → список СКР.',
        ].map((t, i) => step(i + 1, t))}
      </Card>

      <Text style={[T.label, { marginBottom: 8 }]}>Копия данных</Text>
      <Card style={{ marginBottom: 20 }}>
        <Text style={[T.body, { marginBottom: 10, lineHeight: 22 }]}>
          Всё хранится только в этом телефоне, внутри СКР. Раз в неделю сохраняй копию в «Файлы» (вместе с фото): если очистить Safari, данные пропадут.
        </Text>
        <Button
          title="💾 Сохранить копию"
          onPress={async () => {
            const ids = [...data.tasks.flatMap((t) => t.photos), ...data.goals.flatMap((g) => g.photos)];
            const photos: Record<string, string> = {};
            for (const id of ids) {
              const url = await getPhoto(id);
              if (url) photos[id] = url;
            }
            download(`СКР-копия-${today}.json`, JSON.stringify({ data, photos }));
          }}
          style={{ marginBottom: 10 }}
        />
        <Button title="Восстановить из копии" kind="ghost" onPress={restore} />
      </Card>
    </>
  );
}
