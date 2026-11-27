import React, { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { lastDone } from '../engine/agenda';
import { addDays, humanDay } from '../engine/dates';
import { fromDoneDue, nextAfter, repeatLabel } from '../engine/recurrence';
import type { Task } from '../model/types';
import { addTab, deleteTab, toggleDone } from '../store/actions';
import { useStore } from '../store/Store';
import { Button, C, Card, Check, Chip, Chips, Empty, Input, Row, T } from '../ui/kit';
import type { TaskDraft } from './TaskEditor';

/** Next date a task is due, for the list: one-offs their date, repeats their next undone date. */
const nextDate = (t: Task, today: string): string | null => {
  if (!t.date) return null;
  if (!t.repeat) return t.done ? null : t.date;
  if (t.repeat.fromDone) return fromDoneDue(t);
  if (t.date >= today && !t.doneLog.includes(t.date)) return t.date;
  let d = t.date < today ? nextAfter(t.repeat, t.date, addDays(today, -1)) : t.date;
  for (let i = 0; i < 50 && t.doneLog.includes(d); i++) d = nextAfter(t.repeat, t.date, d);
  return d;
};

/** A sphere as a «раздел» of the pult: tabs with lists, repeats, last time done. */
export function SphereScreen({ sphereId, onBack, onEditTask }: { sphereId: string; onBack: () => void; onEditTask: (d: TaskDraft) => void }) {
  const { data, today, update } = useStore();
  const [tab, setTab] = useState<string | null>(null);
  const [newTab, setNewTab] = useState<string | null>(null);
  const s = data.spheres.find((x) => x.id === sphereId);
  if (!s) return <Empty text="Сфера удалена." />;
  const tasks = data.tasks
    .filter((t) => t.sphereId === s.id && (tab === null || t.tabId === tab) && !(t.done && !t.repeat))
    .map((t) => ({ t, next: nextDate(t, today) }))
    .sort((a, b) => (a.next ?? '9999').localeCompare(b.next ?? '9999'));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
      <Pressable onPress={onBack} hitSlop={10} style={{ marginBottom: 12 }}>
        <Text style={{ color: C.accent, fontSize: 16 }}>‹ Цели</Text>
      </Pressable>
      <Text style={T.h1}>
        {s.emoji} {s.name}
      </Text>
      <Text style={[T.small, { marginBottom: 12 }]}>Все дела сферы. 🔁 — повторяется: отметь «сделано», и следующая дата поставится сама.</Text>

      <Chips>
        <Chip label={`Все · ${data.tasks.filter((t) => t.sphereId === s.id && !(t.done && !t.repeat)).length}`} active={tab === null} onPress={() => setTab(null)} />
        {s.tabs.map((tb) => (
          <Chip key={tb.id} label={`${tb.name} · ${data.tasks.filter((t) => t.tabId === tb.id && !(t.done && !t.repeat)).length}`} active={tab === tb.id} onPress={() => setTab(tb.id)} />
        ))}
        <Chip label="+ Вкладка" onPress={() => setNewTab('')} />
      </Chips>
      {newTab !== null ? (
        <Row style={{ marginBottom: 12 }}>
          <Input value={newTab} onChangeText={setNewTab} placeholder="Например: Уход и красота" autoFocus style={{ flex: 1, marginRight: 8 }} />
          <Button
            title="Добавить"
            disabled={!newTab.trim()}
            onPress={() => {
              update((d) => addTab(d, s.id, newTab.trim()));
              setNewTab(null);
            }}
          />
        </Row>
      ) : null}

      <Card style={{ paddingVertical: 4 }}>
        {tasks.length ? (
          tasks.map(({ t, next }, i) => {
            const late = next !== null && next < today;
            const last = lastDone(t);
            const doneToday = t.repeat ? t.doneLog.includes(today) : t.done;
            return (
              <Pressable key={t.id} onPress={() => onEditTask({ task: t })} style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <Row style={{ alignItems: 'flex-start' }}>
                  <Check
                    done={doneToday}
                    color={s.color}
                    label={t.title}
                    onPress={() => update((d) => toggleDone(d, t.id, today))}
                  />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={T.body}>{t.title}</Text>
                    <Text style={[T.small, late && { color: C.warn }]}>
                      {next ? `${t.repeat ? 'следующий раз ' : ''}${humanDay(next, today)}` : 'без даты'}
                      {t.times.length ? ` · ${t.times[0]}` : ''}
                      {t.repeat ? ` · 🔁 ${repeatLabel(t.repeat)}` : ''}
                      {late ? ' · не выполнено' : ''}
                      {t.warn ? ' · ⚠️' : ''}
                      {last ? ` · последний раз ${humanDay(last, today)}` : ''}
                    </Text>
                  </View>
                </Row>
              </Pressable>
            );
          })
        ) : (
          <Empty text="Пока пусто" />
        )}
      </Card>
      <Button title="+ Добавить" style={{ marginTop: 14 }} onPress={() => onEditTask({ sphereId: s.id, tabId: tab, date: null })} />
      {tab ? (
        <Pressable
          style={{ marginTop: 16 }}
          onPress={() =>
            Alert.alert('Удалить вкладку?', 'Дела останутся в сфере, без вкладки.', [
              { text: 'Отмена', style: 'cancel' },
              {
                text: 'Удалить',
                style: 'destructive',
                onPress: () => {
                  update((d) => deleteTab(d, s.id, tab));
                  setTab(null);
                },
              },
            ])
          }
        >
          <Text style={{ color: C.warn, textAlign: 'center' }}>Удалить вкладку</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}
