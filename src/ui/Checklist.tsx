import React, { useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';
import { humanDay } from '../engine/dates';
import type { Task } from '../model/types';
import { addPoint, deleteTask, resetChecklist, toggleDone } from '../store/actions';
import { useStore } from '../store/Store';
import { confirmAction } from './dialog';
import { C, Check, Row, T } from './kit';

/** "🔔 сб, 13 дек 09:00" for a task with a date or times. */
const reminderText = (t: Task, today: string) => {
  if (!t.date && !t.times.length) return '';
  const icon = t.kind === 'alarm' ? '⏰' : '🔔';
  return `${icon} ${t.date ? humanDay(t.date, today) : ''}${t.times.length ? ` ${[...t.times].sort()[0]}` : ''}`.trim();
};

/**
 * A checklist: tap the circle to tick a point («взято», «куплено»), type in the last row to add one,
 * tap a point's text to give it its own reminder or alarm.
 */
export function Checklist({ list, onEditTask, startOpen }: { list: Task; onEditTask: (t: Task) => void; startOpen?: boolean }) {
  const { data, today, update } = useStore();
  const [open, setOpen] = useState(!!startOpen);
  const [text, setText] = useState('');
  const points = data.tasks.filter((t) => t.listId === list.id);
  const done = points.filter((p) => p.done).length;
  const color = data.spheres.find((s) => s.id === list.sphereId)?.color ?? C.accent;
  const rem = reminderText(list, today);

  const add = () => {
    const v = text.trim();
    if (!v) return;
    update((d) => addPoint(d, list.id, v, today));
    setText('');
  };

  return (
    <View style={{ backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.line, marginBottom: 12, overflow: 'hidden' }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Список ${list.title}`} style={{ padding: 14 }}>
        <Row>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[T.h3, { fontSize: 17 }]} numberOfLines={1}>
              📋 {list.title}
            </Text>
            <Text style={[T.small, { fontSize: 12 }]}>
              {points.length ? `готово ${done} из ${points.length}` : 'пунктов пока нет'}
              {rem ? ` · ${rem}` : ''}
            </Text>
          </View>
          <Text style={{ fontSize: 20, color, marginLeft: 8, transform: [{ rotate: open ? '90deg' : '0deg' }] }}>›</Text>
        </Row>
        {points.length ? (
          <View style={{ height: 5, borderRadius: 3, backgroundColor: C.line, marginTop: 8 }}>
            <View style={{ width: `${Math.round((done / points.length) * 100)}%`, height: 5, borderRadius: 3, backgroundColor: color }} />
          </View>
        ) : null}
      </Pressable>

      {open ? (
        <View style={{ paddingHorizontal: 14, paddingBottom: 12 }}>
          {points.map((p) => {
            const r = reminderText(p, today);
            return (
              <Row key={p.id} style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line }}>
                <Check done={p.done} color={color} label={p.title} onPress={() => update((d) => toggleDone(d, p.id, today))} />
                <Pressable onPress={() => onEditTask(p)} style={{ flex: 1, marginLeft: 10, minWidth: 0 }} accessibilityLabel={`Изменить: ${p.title}`}>
                  <Text style={[T.body, { fontSize: 15 }, p.done && { color: C.faint, textDecorationLine: 'line-through' }]}>{p.title}</Text>
                  {r || p.note ? (
                    <Text style={[T.small, { fontSize: 12 }]} numberOfLines={1}>
                      {[r, p.note].filter(Boolean).join(' · ')}
                    </Text>
                  ) : null}
                </Pressable>
              </Row>
            );
          })}
          <Row style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 6 }}>
            <Text style={{ fontSize: 20, color: C.faint, width: 26, textAlign: 'center' }}>＋</Text>
            <TextInput
              value={text}
              onChangeText={setText}
              onSubmitEditing={add}
              placeholder="Новый пункт и Enter"
              placeholderTextColor={C.faint}
              returnKeyType="done"
              blurOnSubmit={false}
              style={[{ flex: 1, marginLeft: 10, fontSize: 15, color: C.ink, paddingVertical: 8, minWidth: 0 }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null]}
            />
            {text.trim() ? (
              <Pressable onPress={add} hitSlop={8}>
                <Text style={{ color: C.accent, fontWeight: '700' }}>Добавить</Text>
              </Pressable>
            ) : null}
          </Row>

          <Row style={{ marginTop: 10, flexWrap: 'wrap' }}>
            <Pressable onPress={() => onEditTask(list)} style={{ marginRight: 16, paddingVertical: 4 }}>
              <Text style={{ color: C.accent, fontWeight: '600' }}>{rem ? '🔔 Напоминание' : '🔔 Напомнить'}</Text>
            </Pressable>
            {done ? (
              <Pressable onPress={() => update((d) => resetChecklist(d, list.id))} style={{ marginRight: 16, paddingVertical: 4 }}>
                <Text style={{ color: C.accent, fontWeight: '600' }}>↺ Снять галочки</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => confirmAction('Удалить список?', `«${list.title}» и все его пункты.`, 'Удалить', () => update((d) => deleteTask(d, list.id)))}
              style={{ paddingVertical: 4 }}
            >
              <Text style={{ color: C.warn, fontWeight: '600' }}>Удалить</Text>
            </Pressable>
          </Row>
        </View>
      ) : null}
    </View>
  );
}
