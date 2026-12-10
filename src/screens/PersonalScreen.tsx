import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { agenda, sphereOf } from '../engine/agenda';
import { addDays, fromISO, humanDay } from '../engine/dates';
import { mondayOf, weekBalance } from '../engine/progress';
import { setWheel, toggleDone } from '../store/actions';
import { useStore } from '../store/Store';
import { C, Card, Check, Chip, Chips, Row, T } from '../ui/kit';
import { Wheel } from '../ui/Wheel';
import type { TaskDraft } from './TaskEditor';

const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const MONTHS_GEN = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const range = (mon: string) => {
  const a = fromISO(mon);
  const b = fromISO(addDays(mon, 6));
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()}–${b.getDate()} ${MONTHS_GEN[b.getMonth()]}`
    : `${a.getDate()} ${MONTHS_GEN[a.getMonth()]} – ${b.getDate()} ${MONTHS_GEN[b.getMonth()]}`;
};

/** «Личное» from the pult: week balance, balance wheel and a month calendar. */
export function PersonalScreen({ onEditTask }: { onEditTask: (d: TaskDraft) => void }) {
  const { data, today, update } = useStore();
  const [week, setWeek] = useState(() => mondayOf(today));
  const [month, setMonth] = useState(() => today.slice(0, 7));
  const [picked, setPicked] = useState(today);
  const bal = weekBalance(data, week, today);
  const thisWeek = mondayOf(today);

  const sphereFor = (key: string) => data.spheres.find((s) => s.wheel === key)?.id ?? data.spheres[0]?.id;

  // month grid from Monday before the 1st, 6 weeks
  const first = `${month}-01`;
  const gridStart = mondayOf(first);
  const cells = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const shiftMonth = (n: number) => {
    const d = fromISO(first);
    const m = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
    setMonth(`${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`);
  };
  const dayItems = agenda(data, picked, today);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
      <Text style={[T.small, { color: C.accent, fontWeight: '700' }]}>Только для тебя</Text>
      <Text style={[T.h1, { marginBottom: 14 }]}>Личное</Text>

      <Card style={{ marginBottom: 16 }}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <Text style={T.h2}>Баланс недели</Text>
          <Row>
            <Pressable onPress={() => setWeek(addDays(week, -7))} hitSlop={10} accessibilityLabel="Прошлая неделя">
              <Text style={{ fontSize: 20, color: C.accent, paddingHorizontal: 8 }}>‹</Text>
            </Pressable>
            <Pressable onPress={() => setWeek(thisWeek)}>
              <Text style={[T.small, { color: C.ink }]}>{week === thisWeek ? 'эта неделя' : range(week)}</Text>
            </Pressable>
            <Pressable onPress={() => setWeek(addDays(week, 7))} hitSlop={10} accessibilityLabel="Следующая неделя">
              <Text style={{ fontSize: 20, color: C.accent, paddingHorizontal: 8 }}>›</Text>
            </Pressable>
          </Row>
        </Row>
        {bal.blocks.map((b) => (
          <Row key={b.name} style={{ marginBottom: 10 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: b.color, marginRight: 10 }} />
            <View style={{ flex: 1 }}>
              <Text style={[T.body, { fontWeight: '600', fontSize: 15 }]}>{b.name}</Text>
              <Text style={T.small}>
                оценка {b.avg.toFixed(1).replace('.', ',')} · дел {b.n}, сделано {b.done}
              </Text>
            </View>
            <View style={{ width: 80, height: 6, borderRadius: 3, backgroundColor: C.line }}>
              <View style={{ width: `${b.n ? Math.round((b.done / b.n) * 100) : 0}%`, height: 6, borderRadius: 3, backgroundColor: b.color }} />
            </View>
          </Row>
        ))}
        {bal.skew ? (
          <Text style={[T.body, { fontSize: 14, marginTop: 4 }]}>
            <Text style={{ fontWeight: '700' }}>Неделя перекошена:</Text> {bal.skew.share}% дел — «{bal.skew.name}».
          </Text>
        ) : null}
        {bal.low.length ? (
          <>
            <Text style={[T.body, { fontSize: 14, fontWeight: '700', marginTop: 8, marginBottom: 6 }]}>Низкая оценка и ни одного дела на неделе:</Text>
            <Chips>
              {bal.low.map((l) => (
                <Chip
                  key={l.key}
                  label={`+ ${l.short} (${l.score})`}
                  onPress={() => onEditTask({ sphereId: sphereFor(l.key), date: week <= today && today <= addDays(week, 6) ? today : week })}
                />
              ))}
            </Chips>
          </>
        ) : (
          <Text style={[T.small, { marginTop: 4 }]}>Во всех слабых сферах есть дела на неделю.</Text>
        )}
      </Card>

      <Card style={{ marginBottom: 16 }}>
        <Text style={T.h2}>Колесо баланса</Text>
        <Wheel scores={data.wheel} onScore={(k, v) => update((d) => setWheel(d, k, v, thisWeek))} />
        <Text style={T.small}>Нажми на кольцо в сфере, чтобы поставить оценку от 1 до 10. Какая папка в какую сферу колеса идёт — в папке → «Изменить».</Text>
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <Pressable onPress={() => shiftMonth(-1)} hitSlop={10} accessibilityLabel="Прошлый месяц">
            <Text style={{ fontSize: 22, color: C.accent, paddingHorizontal: 8 }}>‹</Text>
          </Pressable>
          <Text style={T.h2}>
            {MONTHS[fromISO(first).getMonth()]} {fromISO(first).getFullYear()}
          </Text>
          <Pressable onPress={() => shiftMonth(1)} hitSlop={10} accessibilityLabel="Следующий месяц">
            <Text style={{ fontSize: 22, color: C.accent, paddingHorizontal: 8 }}>›</Text>
          </Pressable>
        </Row>
        <View style={{ flexDirection: 'row' }}>
          {['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map((d) => (
            <Text key={d} style={[T.small, { flex: 1, textAlign: 'center', fontSize: 11 }]}>
              {d}
            </Text>
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {cells.map((d) => {
            const inMonth = d.startsWith(month);
            const items = inMonth ? agenda(data, d, today) : [];
            const colors = [...new Set(items.map((x) => sphereOf(data, x.task.sphereId).color))].slice(0, 3);
            const sel = d === picked;
            return (
              <Pressable
                key={d}
                onPress={() => setPicked(d)}
                accessibilityLabel={`${humanDay(d, today)}, дел ${items.length}`}
                style={{ width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' }}
              >
                <View
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 17,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: sel ? C.ink : d === today ? C.accentSoft : 'transparent',
                  }}
                >
                  <Text style={{ color: sel ? '#fff' : inMonth ? C.ink : C.faint, fontWeight: d === today ? '800' : '500' }}>{fromISO(d).getDate()}</Text>
                </View>
                <View style={{ flexDirection: 'row', height: 6, marginTop: 1 }}>
                  {colors.map((c) => (
                    <View key={c} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: c, marginHorizontal: 1 }} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
        <Text style={[T.h3, { marginTop: 12, marginBottom: 6 }]}>{humanDay(picked, today)}</Text>
        {dayItems.length ? (
          dayItems.map((x) => {
            const s = sphereOf(data, x.task.sphereId);
            return (
              <Pressable key={x.task.id} onPress={() => onEditTask({ task: x.task })} style={{ paddingVertical: 8 }}>
                <Row>
                  <Check done={x.done} color={s.color} label={x.task.title} onPress={() => update((d) => toggleDone(d, x.task.id, picked))} />
                  <Text style={[T.body, { flex: 1, marginLeft: 10 }, x.done && { color: C.faint, textDecorationLine: 'line-through' }]}>
                    {s.emoji} {x.task.title}
                  </Text>
                  {x.time ? <Text style={T.small}>{x.time}</Text> : null}
                </Row>
              </Pressable>
            );
          })
        ) : (
          <Pressable onPress={() => onEditTask({ date: picked })}>
            <Text style={{ color: C.accent }}>Дел нет. + Добавить на этот день</Text>
          </Pressable>
        )}
      </Card>
    </ScrollView>
  );
}
