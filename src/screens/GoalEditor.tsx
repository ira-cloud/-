import React, { useEffect, useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import type { Goal } from '../model/types';
import { addDays } from '../engine/dates';
import { addGoal, deleteGoal, updateGoal } from '../store/actions';
import { useStore } from '../store/Store';
import { Button, Chip, Chips, DatePick, Field, Input, Row, Sheet, T } from '../ui/kit';

export interface GoalDraft {
  goal?: Goal;
  sphereId?: string;
}

const NUDGES: { label: string; v: number | null }[] = [
  { label: 'Не напоминать', v: null },
  { label: '2 дня', v: 2 },
  { label: '3 дня', v: 3 },
  { label: 'Неделя', v: 7 },
  { label: '2 недели', v: 14 },
];

const parseNum = (v: string): number | null => {
  const n = Number(v.replace(',', '.').replace(/\s/g, ''));
  return v.trim() && isFinite(n) ? n : null;
};

export function GoalEditor({ draft, onClose, onDeleted }: { draft: GoalDraft | null; onClose: () => void; onDeleted?: () => void }) {
  const { data, today, update } = useStore();
  const editing = draft?.goal;
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [sphereId, setSphereId] = useState('');
  const [deadline, setDeadline] = useState<string | null>(null);
  const [pinned, setPinned] = useState(true);
  const [nudgeDays, setNudgeDays] = useState<number | null>(3);
  const [start, setStart] = useState<string | null>(null);
  const [mA, setMA] = useState('');
  const [mB, setMB] = useState('');
  const [unit, setUnit] = useState('');

  useEffect(() => {
    if (!draft) return;
    const g = draft.goal;
    setTitle(g?.title ?? '');
    setNote(g?.note ?? '');
    setSphereId(g?.sphereId ?? draft.sphereId ?? data.spheres[0]?.id ?? '');
    setDeadline(g?.deadline ?? null);
    setPinned(g?.pinned ?? true);
    setNudgeDays(g ? g.nudgeDays : 3);
    setStart(g?.start ?? null);
    setMA(g?.measure ? String(g.measure.start) : '');
    setMB(g?.measure ? String(g.measure.target) : '');
    setUnit(g?.measure?.unit ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  const save = () => {
    const a = parseNum(mA);
    const b = parseNum(mB);
    const measure = a !== null && b !== null && a !== b ? { start: a, target: b, unit: unit.trim(), log: editing?.measure?.log ?? [] } : null;
    const fields = { title: title.trim(), note: note.trim(), sphereId, deadline, pinned, nudgeDays, start, measure };
    update((d) => (editing ? updateGoal(d, editing.id, fields) : addGoal(d, fields, today)));
    onClose();
  };

  const remove = () =>
    Alert.alert('Удалить цель?', 'Все её шаги тоже удалятся.', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: () => {
          update((d) => deleteGoal(d, editing!.id));
          onClose();
          onDeleted?.();
        },
      },
    ]);

  return (
    <Sheet visible={!!draft} title={editing ? 'Цель' : 'Новая цель'} onClose={onClose} onSave={save} canSave={!!title.trim() && !!sphereId}>
      <Field label="Цель">
        <Input value={title} onChangeText={setTitle} placeholder="Например: 1000 подписчиков к весне" autoFocus={!editing} />
      </Field>
      <Field label="Заметка-стикер">
        <Input value={note} onChangeText={setNote} placeholder="Зачем это мне, что важно помнить" multiline />
      </Field>
      <Field label="Сфера">
        <Chips>
          {data.spheres
            .slice()
            .sort((a, b) => a.order - b.order)
            .map((s) => (
              <Chip key={s.id} label={`${s.emoji} ${s.name}`} color={s.color} active={s.id === sphereId} onPress={() => setSphereId(s.id)} />
            ))}
        </Chips>
      </Field>
      <Field label="Срок">
        <Chips>
          <Chip label="Без срока" active={!deadline} onPress={() => setDeadline(null)} />
          <Chip label="Через месяц" active={false} onPress={() => setDeadline(addDays(today, 30))} />
          <Chip label="Через 3 месяца" active={false} onPress={() => setDeadline(addDays(today, 91))} />
        </Chips>
        {deadline ? <DatePick value={deadline} onChange={setDeadline} /> : null}
      </Field>
      <Field label="Точка А → точка Б (необязательно)">
        <Text style={[T.small, { marginBottom: 8 }]}>Если цель меряется числом: подписчики, вес, накопления. Тогда на графике будет «Вы здесь».</Text>
        <Row>
          <Input value={mA} onChangeText={setMA} keyboardType="decimal-pad" placeholder="Сейчас (А)" style={{ flex: 1, marginRight: 8 }} />
          <Input value={mB} onChangeText={setMB} keyboardType="decimal-pad" placeholder="Цель (Б)" style={{ flex: 1, marginRight: 8 }} />
          <Input value={unit} onChangeText={setUnit} placeholder="чего" style={{ flex: 1 }} />
        </Row>
      </Field>
      <Field label="Начало пути">
        <Chips>
          <Chip label="С момента создания" active={!start} onPress={() => setStart(null)} />
          <Chip label="Выбрать дату" active={!!start} onPress={() => setStart(start ?? editing?.createdAt ?? today)} />
        </Chips>
        {start ? <DatePick value={start} onChange={setStart} /> : null}
      </Field>
      <Field label="Напомнить, если по цели ничего не делалось">
        <Chips>
          {NUDGES.map((n) => (
            <Chip key={n.label} label={n.label} active={nudgeDays === n.v} onPress={() => setNudgeDays(n.v)} />
          ))}
        </Chips>
      </Field>
      <Row style={{ justifyContent: 'space-between', marginBottom: 24 }}>
        <View style={{ flex: 1, paddingRight: 12 }}>
          <Text style={T.body}>📌 На экран телефона</Text>
          <Text style={T.small}>Стикер с целью и следующим шагом будет в виджете.</Text>
        </View>
        <Switch value={pinned} onValueChange={setPinned} />
      </Row>
      {editing ? <Button title="Удалить цель" kind="danger" onPress={remove} /> : null}
    </Sheet>
  );
}
