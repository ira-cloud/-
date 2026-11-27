import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useStore } from '../store/Store';
import { C, Chip, Chips, Empty, Row, T } from '../ui/kit';
import { Sticky } from '../ui/Sticky';
import type { GoalDraft } from './GoalEditor';

export function GoalsScreen({
  onOpenGoal,
  onNewGoal,
  onOpenSphere,
}: {
  onOpenGoal: (id: string) => void;
  onNewGoal: (d: GoalDraft) => void;
  onOpenSphere: (id: string) => void;
}) {
  const { data, today } = useStore();
  const [showDone, setShowDone] = useState(false);
  const spheres = data.spheres.slice().sort((a, b) => a.order - b.order);
  const doneCount = data.goals.filter((g) => g.doneAt).length;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
      <Text style={T.h1}>Цели</Text>
      <Text style={[T.small, { marginBottom: 12 }]}>Сфера → цель → шаги. 📌 — цель на экране телефона. Нажми на сферу, чтобы открыть все её дела и вкладки.</Text>
      {doneCount ? (
        <Chips>
          <Chip label="В работе" active={!showDone} onPress={() => setShowDone(false)} />
          <Chip label={`Достигнутые · ${doneCount}`} active={showDone} onPress={() => setShowDone(true)} />
        </Chips>
      ) : null}

      {spheres.map((s) => {
        const goals = data.goals.filter((g) => g.sphereId === s.id && !!g.doneAt === showDone);
        if (showDone && !goals.length) return null;
        let idx = 0;
        return (
          <View key={s.id} style={{ marginTop: 18 }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
              <Pressable onPress={() => onOpenSphere(s.id)} accessibilityRole="button" accessibilityLabel={`Все дела: ${s.name}`} style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1 }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.color, marginRight: 8 }} />
                <Text style={T.h2}>
                  {s.emoji} {s.name}
                </Text>
                <Text style={{ color: C.faint, fontSize: 18, marginLeft: 6 }}>›</Text>
              </Pressable>
              {!showDone ? (
                <Pressable onPress={() => onNewGoal({ sphereId: s.id })} hitSlop={10} accessibilityLabel={`Новая цель: ${s.name}`}>
                  <Text style={{ color: C.accent, fontWeight: '700' }}>+ цель</Text>
                </Pressable>
              ) : null}
            </Row>
            {goals.length ? (
              goals.map((g) => <Sticky key={g.id} data={data} goal={g} index={idx++} today={today} onPress={() => onOpenGoal(g.id)} wide />)
            ) : (
              <Text style={[T.small, { marginLeft: 18 }]}>Пока нет целей</Text>
            )}
          </View>
        );
      })}
      {!spheres.length ? <Empty text="Добавь сферы в настройках." /> : null}
    </ScrollView>
  );
}
