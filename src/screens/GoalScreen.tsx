import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { goalProgress, lastActivity, sphereOf } from '../engine/agenda';
import { countdown, daysBetween, humanDay } from '../engine/dates';
import { doneOn, repeatLabel } from '../engine/recurrence';
import { logMeasure, toggleDone, updateGoal } from '../store/actions';
import { goalPath } from '../engine/progress';
import { photosSupported } from '../services/photos';
import { PhotoStrip } from '../ui/Photos';
import { BurnUp, GoalTrack, paceText, StatusPill } from '../ui/GoalCharts';
import { useStore } from '../store/Store';
import { Button, C, Card, Check, Empty, Input, Row, T } from '../ui/kit';
import type { GoalDraft } from './GoalEditor';
import type { TaskDraft } from './TaskEditor';

export function GoalScreen({ goalId, onBack, onEditGoal, onEditTask }: { goalId: string; onBack: () => void; onEditGoal: (d: GoalDraft) => void; onEditTask: (d: TaskDraft) => void }) {
  const { data, today, update } = useStore();
  const [value, setValue] = useState('');
  const goal = data.goals.find((g) => g.id === goalId);
  if (!goal) return <Empty text="Цель удалена." />;
  const path = goalPath(data, goal, today);
  const s = sphereOf(data, goal.sphereId);
  const p = goalProgress(data, goal.id);
  const steps = data.tasks
    .filter((t) => t.goalId === goal.id)
    .sort((a, b) => Number(!a.repeat && a.done) - Number(!b.repeat && b.done) || (a.date ?? '9999').localeCompare(b.date ?? '9999'));
  const idle = daysBetween(lastActivity(data, goal), today);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <Pressable onPress={onBack} hitSlop={10}>
          <Text style={{ color: C.accent, fontSize: 16 }}>‹ Назад</Text>
        </Pressable>
        <Pressable onPress={() => onEditGoal({ goal })} hitSlop={10}>
          <Text style={{ color: C.accent, fontSize: 16, fontWeight: '700' }}>Изменить</Text>
        </Pressable>
      </Row>

      <Text style={T.small}>
        {s.emoji} {s.name}
      </Text>
      <Text style={[T.h1, { marginTop: 2 }]}>{goal.title}</Text>
      {goal.note ? <Text style={[T.body, { marginTop: 8, fontStyle: 'italic', color: '#4a433b' }]}>{goal.note}</Text> : null}

      <Row style={{ flexWrap: 'wrap', marginTop: 12 }}>
        {[
          goal.deadline ? `📅 ${countdown(goal.deadline, today)}` : 'без срока',
          p.total ? `шагов ${p.done}/${p.total}` : null,
          goal.pinned ? '📌 на экране' : null,
          goal.nudgeDays ? `🔔 если ${goal.nudgeDays} дн. без шагов` : null,
          !goal.doneAt && idle >= 3 ? `последний шаг ${idle} дн. назад` : null,
        ]
          .filter(Boolean)
          .map((x) => (
            <View key={x!} style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, marginRight: 6, marginBottom: 6 }}>
              <Text style={T.small}>{x}</Text>
            </View>
          ))}
      </Row>

      {photosSupported || goal.photos.length ? (
        <View style={{ marginTop: 14 }}>
          <Text style={[T.label, { marginBottom: 6 }]}>Картинки к цели</Text>
          <PhotoStrip ids={goal.photos} size={96} onChange={(ids) => update((d) => updateGoal(d, goal.id, { photos: ids }))} />
        </View>
      ) : null}

      <Card style={{ marginTop: 16 }}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 4 }}>
          <Text style={T.h3}>Путь к цели</Text>
          <StatusPill status={path.status} label={path.statusLabel} />
        </Row>
        <GoalTrack path={path} accent={s.color} />
        <BurnUp path={path} accent={s.color} today={today} />
        <Text style={[T.small, { color: C.ink, marginTop: 6 }]}>{paceText(path)}</Text>
        {goal.measure ? (
          <Row style={{ marginTop: 12 }}>
            <Input
              value={value}
              onChangeText={setValue}
              keyboardType="decimal-pad"
              placeholder={`Сколько сейчас${goal.measure.unit ? `, ${goal.measure.unit}` : ''}`}
              style={{ flex: 1, marginRight: 10 }}
            />
            <Button
              title="Записать"
              disabled={!value.trim() || isNaN(Number(value.replace(',', '.').replace(/\s/g, '')))}
              onPress={() => {
                update((d) => logMeasure(d, goal.id, Number(value.replace(',', '.').replace(/\s/g, '')), today));
                setValue('');
              }}
            />
          </Row>
        ) : (
          <Text style={[T.small, { marginTop: 6 }]}>Прогресс считается по шагам. Чтобы мерить в цифрах (подписчики, кг, €), задай точки А и Б в «Изменить».</Text>
        )}
      </Card>

      <Row style={{ justifyContent: 'space-between', marginTop: 20, marginBottom: 10 }}>
        <Text style={T.h2}>Что сделать</Text>
        <Pressable onPress={() => onEditTask({ goalId: goal.id, sphereId: goal.sphereId })} hitSlop={10}>
          <Text style={{ color: C.accent, fontWeight: '700' }}>+ шаг</Text>
        </Pressable>
      </Row>

      {steps.length ? (
        <Card style={{ paddingVertical: 4 }}>
          {steps.map((t, i) => {
            const day = today;
            const done = t.repeat ? doneOn(t, day) : t.done;
            return (
              <Pressable key={t.id} onPress={() => onEditTask({ task: t })} style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
                <Row>
                  <Check done={done} color={s.color} label={t.title} onPress={() => update((d) => toggleDone(d, t.id, day))} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[T.body, done && !t.repeat && { color: C.faint, textDecorationLine: 'line-through' }]}>{t.title}</Text>
                    <Text style={T.small}>
                      {t.repeat ? repeatLabel(t.repeat) : t.date ? humanDay(t.date, today) : 'когда-нибудь'}
                      {t.times.length ? ` · 🔔 ${t.times.length > 2 ? `${t.times.length} раз` : t.times.join(', ')}` : ''}
                    </Text>
                  </View>
                </Row>
              </Pressable>
            );
          })}
        </Card>
      ) : (
        <Empty text="Разбей цель на конкретные шаги с датами — тогда приложение будет о них напоминать." />
      )}

      <View style={{ marginTop: 28 }}>
        {goal.doneAt ? (
          <Button title="Вернуть в работу" kind="ghost" onPress={() => update((d) => updateGoal(d, goal.id, { doneAt: null }))} />
        ) : (
          <Button title="🎉 Цель достигнута" kind="ghost" onPress={() => update((d) => updateGoal(d, goal.id, { doneAt: today, pinned: false }))} />
        )}
      </View>
    </ScrollView>
  );
}
