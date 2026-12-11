import React, { useState } from 'react';
import { ActionSheetIOS, Alert, Linking, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { agenda, SECTION_TITLES, sections, sphereOf } from '../engine/agenda';
import { addDays, fromISO, humanDay, WEEKDAY_SHORT } from '../engine/dates';
import { repeatLabel } from '../engine/recurrence';
import { moveTask, toggleDone } from '../store/actions';
import { sendPrepared } from '../services/send';
import { SendToRemindersButton } from './WebTools';
import { useStore } from '../store/Store';
import { C, Card, Check, Empty, Row, T } from '../ui/kit';
import { Sticky } from '../ui/Sticky';
import type { TaskDraft } from './TaskEditor';
import type { Task } from '../model/types';

export function TodayScreen({ onEditTask, onOpenGoal }: { onEditTask: (d: TaskDraft) => void; onOpenGoal: (id: string) => void }) {
  const { data, today, update } = useStore();
  const [day, setDay] = useState(today);
  const items = agenda(data, day, today);
  const pinned = data.goals.filter((g) => g.pinned && !g.doneAt);
  const open = items.filter((x) => !x.done).length;

  const more = (t: Task) => {
    const actions: [string, () => void][] = [['Изменить', () => onEditTask({ task: t })]];
    if (!t.repeat) actions.push(['Перенести на завтра', () => update((d) => moveTask(d, t.id, addDays(today, 1)))]);
    if (t.goalId) actions.push(['Открыть цель', () => onOpenGoal(t.goalId!)]);
    if (Platform.OS === 'web') {
      // the web has no action sheet: open the task, «на завтра» is in the editor
      onEditTask({ task: t });
    } else if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions({ options: [...actions.map((a) => a[0]), 'Отмена'], cancelButtonIndex: actions.length, title: t.title }, (i) =>
        actions[i]?.[1](),
      );
    } else {
      Alert.alert(t.title, undefined, [...actions.map(([text, onPress]) => ({ text, onPress })), { text: 'Отмена', style: 'cancel' as const }]);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
        <Text style={T.small}>{humanDay(day, today) === 'сегодня' ? fromISO(day).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }) : ''}</Text>
        <Text style={T.h1}>{day === today ? 'Сегодня' : humanDay(day, today)}</Text>
        <Text style={[T.small, { marginTop: 2 }]}>{items.length ? `Осталось ${open} из ${items.length}` : 'Ничего не запланировано'}</Text>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingVertical: 14 }}>
        {Array.from({ length: 14 }, (_, i) => addDays(today, i)).map((d) => {
          const active = d === day;
          const count = agenda(data, d, today).filter((x) => !x.done).length;
          return (
            <Pressable
              key={d}
              onPress={() => setDay(d)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={{ width: 46, paddingVertical: 8, marginRight: 8, borderRadius: 14, alignItems: 'center', backgroundColor: active ? C.ink : C.card, borderWidth: 1, borderColor: active ? C.ink : C.line }}
            >
              <Text style={{ fontSize: 11, color: active ? '#fff' : C.muted }}>{WEEKDAY_SHORT[fromISO(d).getDay()]}</Text>
              <Text style={{ fontSize: 17, fontWeight: '700', color: active ? '#fff' : C.ink }}>{fromISO(d).getDate()}</Text>
              <View style={{ width: 5, height: 5, borderRadius: 3, marginTop: 3, backgroundColor: count ? (active ? '#fff' : C.accent) : 'transparent' }} />
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={{ paddingHorizontal: 16 }}>
        <SendToRemindersButton />
      </View>

      {pinned.length && day === today ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 18, paddingTop: 4 }}>
          {pinned.map((g, i) => (
            <Sticky key={g.id} data={data} goal={g} index={i} today={today} onPress={() => onOpenGoal(g.id)} />
          ))}
        </ScrollView>
      ) : null}

      <View style={{ paddingHorizontal: 16 }}>
        {items.length
          ? sections(items).map((sec) => (
              <View key={sec.key} style={{ marginBottom: 16 }}>
                <Text style={[T.label, { marginBottom: 6, color: sec.key === 'high' ? C.warn : C.muted }]}>
                  {SECTION_TITLES[sec.key]} · {sec.items.length}
                </Text>
                <Card style={{ paddingVertical: 4, opacity: sec.key === 'low' ? 0.85 : 1 }}>
                  {sec.items.map((x, i) => {
                    const s = sphereOf(data, x.task.sphereId);
                    const goal = x.task.goalId ? data.goals.find((g) => g.id === x.task.goalId) : null;
                    const icon = x.task.kind === 'alarm' ? '⏰' : x.task.kind === 'call' ? '📞' : x.task.kind === 'message' ? '✉️' : '🔔';
                    return (
                      <Pressable
                        key={x.task.id}
                        onPress={() => onEditTask({ task: x.task })}
                        onLongPress={() => more(x.task)}
                        style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}
                      >
                        <Row style={{ alignItems: 'flex-start' }}>
                          <Check done={x.done} color={s.color} label={x.task.title} onPress={() => update((d) => toggleDone(d, x.task.id, day))} />
                          <View style={{ flex: 1, marginLeft: 12 }}>
                            <Text style={[T.body, sec.key === 'high' && { fontWeight: '700' }, x.done && { color: C.faint, textDecorationLine: 'line-through' }]}>
                              {x.task.title}
                            </Text>
                            {x.task.kind === 'message' && x.task.message ? (
                              <Text style={[T.small, { color: '#5d554c', fontStyle: 'italic' }]} numberOfLines={2}>
                                «{x.task.message}»
                              </Text>
                            ) : null}
                            {x.task.note ? (
                              <Text style={[T.small, { color: '#5d554c' }]} numberOfLines={2}>
                                {x.task.note}
                              </Text>
                            ) : null}
                            <Text style={T.small} numberOfLines={1}>
                              {s.emoji} {goal ? goal.title : s.name}
                              {x.task.listId ? ` · ${data.tasks.find((l) => l.id === x.task.listId)?.title ?? ''}` : ''}
                              {x.task.repeat ? ` · ${repeatLabel(x.task.repeat)}` : ''}
                              {x.moved ? ' · ↪ перенесено' : ''}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end', marginLeft: 8 }}>
                            {x.task.times.length ? (
                              <Text style={[T.small, { color: C.ink, fontWeight: '600' }]}>
                                {x.task.times.length > 2 ? `${x.task.times.length}× ${icon}` : `${icon} ${x.task.times.join(', ')}`}
                              </Text>
                            ) : null}
                            {x.task.kind === 'call' && x.task.phone ? (
                              <Pressable
                                onPress={() => Linking.openURL(`tel:${x.task.phone!.replace(/[^+\d]/g, '')}`)}
                                hitSlop={8}
                                accessibilityLabel={`Позвонить ${x.task.phone}`}
                                style={{ marginTop: 4, backgroundColor: C.good, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}
                              >
                                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>Позвонить</Text>
                              </Pressable>
                            ) : x.task.kind === 'message' && !x.done ? (
                              <Pressable
                                onPress={async () => {
                                  if (await sendPrepared(x.task)) update((d) => toggleDone(d, x.task.id, day));
                                }}
                                hitSlop={8}
                                accessibilityLabel={`Отправить: ${x.task.title}`}
                                style={{ marginTop: 4, backgroundColor: C.accent, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}
                              >
                                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>Отправить</Text>
                              </Pressable>
                            ) : (
                              <Pressable onPress={() => more(x.task)} hitSlop={10} accessibilityLabel="Ещё">
                                <Text style={{ color: C.faint, fontSize: 18 }}>⋯</Text>
                              </Pressable>
                            )}
                          </View>
                        </Row>
                      </Pressable>
                    );
                  })}
                </Card>
              </View>
            ))
          : null}
        {!items.length ? (
          <Empty text={data.goals.length ? 'На этот день дел нет. Нажми «+», чтобы добавить.' : 'Начни с целей: вкладка «Цели» → «+ цель». Потом добавь к ним шаги с напоминаниями.'} />
        ) : null}
      </View>
    </ScrollView>
  );
}
