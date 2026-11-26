import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { AppData, Goal } from '../model/types';
import { STICKY_COLORS } from '../model/defaults';
import { goalProgress, nextStep, sphereOf } from '../engine/agenda';
import { countdown } from '../engine/dates';
import { C } from './kit';

/** A goal drawn as a sticky note, the same look as the home-screen widget. */
export function Sticky({ data, goal, index, today, onPress, wide }: { data: AppData; goal: Goal; index: number; today: string; onPress: () => void; wide?: boolean }) {
  const s = sphereOf(data, goal.sphereId);
  const p = goalProgress(data, goal.id);
  const next = nextStep(data, goal.id, today);
  const late = goal.deadline && goal.deadline < today;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Цель ${goal.title}`}
      style={({ pressed }) => ({
        width: wide ? undefined : 220,
        marginRight: wide ? 0 : 12,
        marginBottom: wide ? 12 : 0,
        backgroundColor: STICKY_COLORS[index % STICKY_COLORS.length],
        borderRadius: 6,
        padding: 14,
        transform: [{ rotate: wide ? '0deg' : index % 2 ? '1deg' : '-1deg' }],
        shadowColor: '#000',
        shadowOpacity: 0.08,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ height: 4, width: 36, borderRadius: 2, backgroundColor: s.color, marginBottom: 10 }} />
      <Text style={{ fontSize: 12, color: '#6b6257', marginBottom: 4 }}>
        {s.emoji} {s.name}
        {goal.pinned ? '  📌' : ''}
      </Text>
      <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink }} numberOfLines={wide ? undefined : 2}>
        {goal.title}
      </Text>
      {goal.note ? (
        <Text style={{ fontSize: 14, color: '#4a433b', marginTop: 6, fontStyle: 'italic' }} numberOfLines={wide ? undefined : 3}>
          {goal.note}
        </Text>
      ) : null}
      {next ? (
        <Text style={{ fontSize: 14, color: C.ink, marginTop: 8 }} numberOfLines={2}>
          → {next.title}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 }}>
        <Text style={{ fontSize: 12, color: '#6b6257' }}>{p.total ? `шагов ${p.done}/${p.total}` : 'шагов пока нет'}</Text>
        {goal.deadline ? <Text style={{ fontSize: 12, color: late ? C.warn : '#6b6257', fontWeight: late ? '700' : '400' }}>{countdown(goal.deadline, today)}</Text> : null}
      </View>
      {p.total ? (
        <View style={{ height: 4, backgroundColor: '#00000012', borderRadius: 2, marginTop: 6 }}>
          <View style={{ height: 4, width: `${Math.round((p.done / p.total) * 100)}%`, backgroundColor: s.color, borderRadius: 2 }} />
        </View>
      ) : null}
    </Pressable>
  );
}
