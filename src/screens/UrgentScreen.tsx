import React, { useRef, useState } from 'react';
import { LayoutAnimation, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { sphereOf } from '../engine/agenda';
import { dueLabel, Folder, FolderItem, FolderMode, folders } from '../engine/folders';
import { toggleDone } from '../store/actions';
import { useStore } from '../store/Store';
import { C, Check, Row, T } from '../ui/kit';
import type { TaskDraft } from './TaskEditor';

const MODES: { key: FolderMode; label: string }[] = [
  { key: 'priority', label: 'По важности' },
  { key: 'spheres', label: 'По папкам' },
  { key: 'goals', label: 'По целям' },
];

const animate = () => {
  if (Platform.OS !== 'web') LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
};

function ItemRow({ x, onEdit, onToggle, first }: { x: FolderItem; onEdit: () => void; onToggle: () => void; first: boolean }) {
  const { data } = useStore();
  const s = sphereOf(data, x.task.sphereId);
  const late = x.inDays !== null && x.inDays < 0;
  const soon = x.inDays !== null && x.inDays >= 0 && x.inDays <= 1;
  return (
    <Pressable onPress={onEdit} style={{ paddingVertical: 10, borderTopWidth: first ? 0 : 1, borderTopColor: 'rgba(0,0,0,0.06)' }}>
      <Row>
        <Check done={x.done} color={s.color} label={x.task.title} onPress={onToggle} />
        <View style={{ flex: 1, marginLeft: 10, minWidth: 0 }}>
          <Text style={[T.body, { fontSize: 15 }, x.done && { color: C.faint, textDecorationLine: 'line-through' }]} numberOfLines={2}>
            {x.task.title}
          </Text>
          <Text style={[T.small, { fontSize: 12 }]} numberOfLines={1}>
            {s.emoji} {s.name}
            {x.task.times.length ? ` · ${[...x.task.times].sort()[0]}` : ''}
            {x.task.photos.length ? ` · 📷 ${x.task.photos.length}` : ''}
          </Text>
        </View>
        <View
          style={{
            marginLeft: 8,
            borderRadius: 999,
            paddingHorizontal: 8,
            paddingVertical: 3,
            backgroundColor: late ? '#C0563F' : soon ? '#F7E1DC' : 'rgba(0,0,0,0.05)',
          }}
        >
          <Text style={{ fontSize: 11, fontWeight: '700', color: late ? '#fff' : soon ? '#C0563F' : C.muted }}>{dueLabel(x)}</Text>
        </View>
      </Row>
    </Pressable>
  );
}

/** One folder: a tab on top, the stack of papers peeking out while closed, the whole list when opened. */
function FolderCard({ f, open, onToggleOpen, onEditTask }: { f: Folder; open: boolean; onToggleOpen: () => void; onEditTask: (d: TaskDraft) => void }) {
  const { update, today } = useStore();
  const n = f.items.length;
  const next = f.items[0];
  return (
    <View style={{ marginBottom: open ? 18 : 10 }}>
      {/* the folder tab */}
      <View style={{ flexDirection: 'row' }}>
        <View style={{ backgroundColor: f.color, borderTopLeftRadius: 10, borderTopRightRadius: 10, paddingHorizontal: 14, paddingVertical: 5, minWidth: 110 }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }} numberOfLines={1}>
            {f.title}
          </Text>
        </View>
      </View>
      <Pressable
        onPress={onToggleOpen}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Папка ${f.title}, дел ${n}`}
        style={{
          backgroundColor: f.paper,
          borderTopRightRadius: 14,
          borderBottomLeftRadius: 14,
          borderBottomRightRadius: 14,
          borderTopWidth: 3,
          borderTopColor: f.color,
          paddingHorizontal: 14,
          paddingTop: 12,
          paddingBottom: open ? 6 : 12,
        }}
      >
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[T.small, { color: C.ink }]} numberOfLines={1}>
              {n ? (open ? f.hint || 'по срочности: сверху самое срочное' : `ближайшее: ${next.task.title}`) : 'пусто'}
            </Text>
            {!open && n ? <Text style={[T.small, { fontSize: 12 }]}>{dueLabel(next)}</Text> : null}
          </View>
          <View style={{ backgroundColor: f.color, borderRadius: 999, minWidth: 28, height: 28, alignItems: 'center', justifyContent: 'center', marginLeft: 10, paddingHorizontal: 8 }}>
            <Text style={{ color: '#fff', fontWeight: '800' }}>{n}</Text>
          </View>
          <Text style={{ marginLeft: 10, fontSize: 18, color: f.color, transform: [{ rotate: open ? '90deg' : '0deg' }] }}>›</Text>
        </Row>

        {!open && n > 1 ? (
          // papers peeking out of a closed folder
          <View style={{ marginTop: 8 }}>
            {f.items.slice(1, 3).map((x, i) => (
              <View key={x.task.id} style={{ backgroundColor: '#fff', opacity: 0.75 - i * 0.25, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 4, marginTop: 3, marginHorizontal: i * 6 }}>
                <Text style={[T.small, { fontSize: 12, color: C.ink }]} numberOfLines={1}>
                  {x.task.title}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {open ? (
          <View style={{ marginTop: 8, backgroundColor: '#fff', borderRadius: 10, paddingHorizontal: 10 }}>
            {n ? (
              f.items.map((x, i) => (
                <ItemRow
                  key={x.task.id}
                  x={x}
                  first={i === 0}
                  onEdit={() => onEditTask({ task: x.task })}
                  onToggle={() => update((d) => toggleDone(d, x.task.id, x.task.repeat ? (x.due && x.due < today ? today : x.due ?? today) : today))}
                />
              ))
            ) : (
              <Text style={[T.small, { paddingVertical: 12 }]}>Здесь пока ничего нет</Text>
            )}
          </View>
        ) : null}
      </Pressable>
    </View>
  );
}

/** «Срочное»: every task in piles by importance, folder or goal, most urgent first; swipe left/right to change the grouping. */
export function UrgentScreen({ onEditTask }: { onEditTask: (d: TaskDraft) => void }) {
  const { data, today } = useStore();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const [opened, setOpened] = useState<Record<string, boolean>>({ 'priority:fire': true, 'priority:high': true });
  const pager = useRef<ScrollView>(null);

  const go = (i: number) => {
    setPage(i);
    pager.current?.scrollTo({ x: i * width, animated: true });
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
        <Text style={T.h1}>Срочное</Text>
        <Text style={[T.small, { marginBottom: 10 }]}>Все дела стопками. Нажми, чтобы раскрыть: самое срочное сверху. Листай вбок, чтобы разложить по папкам или целям.</Text>
        <View style={{ flexDirection: 'row', backgroundColor: C.line, borderRadius: 12, padding: 3, marginBottom: 10 }}>
          {MODES.map((m, i) => (
            <Pressable
              key={m.key}
              onPress={() => go(i)}
              accessibilityRole="tab"
              accessibilityState={{ selected: page === i }}
              style={{ flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: 'center', backgroundColor: page === i ? C.card : 'transparent' }}
            >
              <Text style={{ fontWeight: page === i ? '700' : '500', color: page === i ? C.ink : C.muted, fontSize: 14 }}>{m.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
      <ScrollView
        ref={pager}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
        onScroll={Platform.OS === 'web' ? (e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width)) : undefined}
        scrollEventThrottle={100}
        style={{ flex: 1 }}
      >
        {MODES.map((m) => (
          <ScrollView key={m.key} style={{ width }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }}>
            {folders(data, today, m.key)
              .filter((f) => m.key === 'priority' || f.key === 'done' || f.items.length)
              .map((f) => (
                <FolderCard
                  key={f.key}
                  f={f}
                  open={!!opened[`${m.key}:${f.key}`]}
                  onToggleOpen={() => {
                    animate();
                    const k = `${m.key}:${f.key}`;
                    setOpened({ ...opened, [k]: !opened[k] });
                  }}
                  onEditTask={onEditTask}
                />
              ))}
          </ScrollView>
        ))}
      </ScrollView>
    </View>
  );
}
