import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { lastDone, sphereOf } from '../engine/agenda';
import { fromISO, humanDay } from '../engine/dates';
import { dueLabel, nextDue } from '../engine/folders';
import { repeatLabel } from '../engine/recurrence';
import { ancestry, childrenOf, withDescendants } from '../engine/tree';
import type { AppData, Sphere, Task } from '../model/types';
import { addChecklist, toggleDone } from '../store/actions';
import { LIST_TEMPLATES } from '../model/listTemplates';
import { Checklist } from '../ui/Checklist';
import { useStore } from '../store/Store';
import { Button, C, Card, Check, Chip, Chips, Empty, Input, Row, T } from '../ui/kit';
import { PhotoStrip } from '../ui/Photos';
import { Sticky } from '../ui/Sticky';
import type { FolderDraft } from './FolderEditor';
import type { GoalDraft } from './GoalEditor';
import type { TaskDraft } from './TaskEditor';

/** What sits in a folder and all its subfolders. */
const counts = (data: AppData, id: string, today: string) => {
  const ids = withDescendants(data, id);
  const tasks = data.tasks.filter((t) => ids.has(t.sphereId));
  const open = tasks.filter((t) => t.kind !== 'note' && t.kind !== 'list' && !t.listId && !(t.done && !t.repeat));
  const notes = tasks.filter((t) => t.kind === 'note');
  const lists = tasks.filter((t) => t.kind === 'list');
  const goals = data.goals.filter((g) => ids.has(g.sphereId) && !g.doneAt);
  const dues = open.map((t) => nextDue(t, today)).filter(Boolean) as string[];
  const late = dues.filter((d) => d < today).length;
  const next = open
    .map((t) => ({ t, d: nextDue(t, today) }))
    .filter((x) => x.d)
    .sort((a, b) => a.d!.localeCompare(b.d!))[0];
  return { open: open.length, notes: notes.length, lists: lists.length, goals: goals.length, late, next };
};

const plural = (n: number, forms: [string, string, string]) => {
  const m10 = n % 10;
  const m100 = n % 100;
  return forms[m10 === 1 && m100 !== 11 ? 0 : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? 1 : 2];
};

/** A folder card with a tab on top, like a paper folder. */
function FolderTile({ s, onPress, wide }: { s: Sphere; onPress: () => void; wide?: boolean }) {
  const { data, today } = useStore();
  const c = counts(data, s.id, today);
  const subs = childrenOf(data, s.id).length;
  const bits = [
    c.open ? `${c.open} ${plural(c.open, ['дело', 'дела', 'дел'])}` : '',
    c.lists ? `${c.lists} ${plural(c.lists, ['список', 'списка', 'списков'])}` : '',
    c.notes ? `${c.notes} ${plural(c.notes, ['запись', 'записи', 'записей'])}` : '',
    c.goals ? `${c.goals} ${plural(c.goals, ['цель', 'цели', 'целей'])}` : '',
  ].filter(Boolean);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Папка ${s.name}`} style={({ pressed }) => ({ width: wide ? '100%' : '48%', marginBottom: 14, opacity: pressed ? 0.8 : 1 })}>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ backgroundColor: s.color, borderTopLeftRadius: 9, borderTopRightRadius: 9, height: 14, width: '45%' }} />
      </View>
      <View style={{ backgroundColor: s.color + '22', borderTopWidth: 3, borderTopColor: s.color, borderTopRightRadius: 12, borderBottomLeftRadius: 12, borderBottomRightRadius: 12, padding: 12, minHeight: 104 }}>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Text style={{ fontSize: 24 }}>{s.emoji}</Text>
          {c.late ? (
            <View style={{ backgroundColor: C.warn, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 }}>
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>горит {c.late}</Text>
            </View>
          ) : null}
        </Row>
        <Text style={[T.h3, { marginTop: 4 }]} numberOfLines={2}>
          {s.name}
        </Text>
        <Text style={[T.small, { fontSize: 12 }]} numberOfLines={2}>
          {[subs ? `${subs} ${plural(subs, ['подпапка', 'подпапки', 'подпапок'])}` : '', ...bits].filter(Boolean).join(' · ') || 'пусто'}
        </Text>
        {c.next ? (
          <Text style={[T.small, { fontSize: 12, color: C.ink, marginTop: 4 }]} numberOfLines={1}>
            → {c.next.t.title}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** «Папки»: the top-level folders as a grid, and a button for a new one. */
export function FoldersHome({ onOpen, onNewFolder }: { onOpen: (id: string) => void; onNewFolder: () => void }) {
  const { data } = useStore();
  const top = childrenOf(data, null);
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
      <Text style={T.h1}>Папки</Text>
      <Text style={[T.small, { marginBottom: 14 }]}>Твои разделы жизни. Внутри: подпапки, цели, дела и записи с фото.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
        {top.map((s) => (
          <FolderTile key={s.id} s={s} onPress={() => onOpen(s.id)} />
        ))}
        <Pressable
          onPress={onNewFolder}
          accessibilityRole="button"
          style={{ width: '48%', minHeight: 118, marginTop: 14, marginBottom: 14, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.faint, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontSize: 26, color: C.muted }}>＋</Text>
          <Text style={[T.body, { color: C.muted, fontWeight: '600' }]}>Новая папка</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function TaskRow({ t, first, onEdit }: { t: Task; first: boolean; onEdit: () => void }) {
  const { data, today, update } = useStore();
  const s = sphereOf(data, t.sphereId);
  const due = nextDue(t, today);
  const inDays = due ? Math.round((fromISO(due).getTime() - fromISO(today).getTime()) / 86400000) : null;
  const label = dueLabel({ task: t, due, inDays, done: false });
  const late = inDays !== null && inDays < 0;
  const last = lastDone(t);
  return (
    <Pressable onPress={onEdit} style={{ paddingVertical: 11, borderTopWidth: first ? 0 : 1, borderTopColor: C.line }}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Check done={false} color={s.color} label={t.title} onPress={() => update((d) => toggleDone(d, t.id, t.repeat && due && due >= today ? due : today))} />
        <View style={{ flex: 1, marginLeft: 10, minWidth: 0 }}>
          <Text style={[T.body, { fontSize: 15 }, t.priority === 'high' && { fontWeight: '700' }]}>
            {t.priority === 'high' ? '🔥 ' : ''}
            {t.title}
          </Text>
          <Text style={[T.small, { fontSize: 12 }]} numberOfLines={2}>
            {[t.repeat ? `🔁 ${repeatLabel(t.repeat)}` : '', t.times.length ? [...t.times].sort()[0] : '', last ? `последний раз ${humanDay(last, today)}` : '', t.photos.length ? `📷 ${t.photos.length}` : '']
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <View style={{ marginLeft: 8, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: late ? C.warn : 'rgba(0,0,0,0.05)' }}>
          <Text style={{ fontSize: 11, fontWeight: '700', color: late ? '#fff' : C.muted }}>{label}</Text>
        </View>
      </Row>
    </Pressable>
  );
}

function NoteCard({ t, onEdit }: { t: Task; onEdit: () => void }) {
  const { today } = useStore();
  const soon = t.date && t.date >= today && Math.round((fromISO(t.date).getTime() - fromISO(today).getTime()) / 86400000) <= 30;
  const past = t.date && t.date < today;
  return (
    <Pressable onPress={onEdit} style={{ backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.line, padding: 12, marginBottom: 10 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Text style={[T.body, { fontWeight: '700', flex: 1 }]}>📝 {t.title}</Text>
        {t.date ? (
          <Text style={{ fontSize: 12, fontWeight: '700', color: past ? C.warn : soon ? '#C98A12' : C.muted, marginLeft: 8 }}>
            {past ? 'дата прошла ' : 'до '}
            {t.date.split('-').reverse().join('.')}
          </Text>
        ) : null}
      </Row>
      {t.note ? (
        <Text style={[T.small, { color: '#4a433b', marginTop: 4 }]} numberOfLines={3}>
          {t.note}
        </Text>
      ) : null}
      {t.photos.length ? (
        <View style={{ marginTop: 8 }}>
          <PhotoStrip ids={t.photos} size={56} />
        </View>
      ) : null}
    </Pressable>
  );
}

const SectionHead = ({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) => (
  <Row style={{ justifyContent: 'space-between', marginTop: 20, marginBottom: 8 }}>
    <Text style={T.h2}>{title}</Text>
    {action ? (
      <Pressable onPress={onAction} hitSlop={10}>
        <Text style={{ color: C.accent, fontWeight: '700' }}>{action}</Text>
      </Pressable>
    ) : null}
  </Row>
);

/** One folder: path, subfolders, goals, things to do (most urgent first) and notes. */
export function FolderScreen({
  folderId,
  onOpen,
  onBack,
  onEditTask,
  onEditFolder,
  onNewGoal,
  onOpenGoal,
}: {
  folderId: string;
  onOpen: (id: string) => void;
  onBack: () => void;
  onEditTask: (d: TaskDraft) => void;
  onEditFolder: (d: FolderDraft) => void;
  onNewGoal: (d: GoalDraft) => void;
  onOpenGoal: (id: string) => void;
}) {
  const { data, today, update } = useStore();
  const [picking, setPicking] = useState(false);
  const [newName, setNewName] = useState('');
  const [justMade, setJustMade] = useState<string | null>(null);
  const s = data.spheres.find((x) => x.id === folderId);
  if (!s) return <Empty text="Папка удалена." />;
  const path = ancestry(data, s.id);
  const subs = childrenOf(data, s.id);
  const goals = data.goals.filter((g) => g.sphereId === s.id && !g.doneAt);
  const tasks = data.tasks
    .filter((t) => t.sphereId === s.id && t.kind !== 'note' && t.kind !== 'list' && !t.listId && !(t.done && !t.repeat))
    .map((t) => ({ t, d: nextDue(t, today) }))
    .sort((a, b) => (a.d ?? '9999').localeCompare(b.d ?? '9999') || a.t.title.localeCompare(b.t.title))
    .map((x) => x.t);
  const notes = data.tasks.filter((t) => t.sphereId === s.id && t.kind === 'note').sort((a, b) => a.title.localeCompare(b.title));
  const lists = data.tasks.filter((t) => t.sphereId === s.id && t.kind === 'list');

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
      <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <Pressable onPress={onBack} hitSlop={10}>
          <Text style={{ color: C.accent, fontSize: 16 }}>‹ {path.length > 1 ? path[path.length - 2].name : 'Папки'}</Text>
        </Pressable>
        <Pressable onPress={() => onEditFolder({ folder: s })} hitSlop={10}>
          <Text style={{ color: C.accent, fontSize: 16, fontWeight: '700' }}>Изменить</Text>
        </Pressable>
      </Row>
      {path.length > 1 ? (
        <Text style={[T.small, { marginBottom: 2 }]} numberOfLines={1}>
          {path.slice(0, -1).map((p) => p.name).join(' › ')} ›
        </Text>
      ) : null}
      <Row>
        <View style={{ width: 6, alignSelf: 'stretch', borderRadius: 3, backgroundColor: s.color, marginRight: 10 }} />
        <Text style={[T.h1, { flex: 1 }]}>
          {s.emoji} {s.name}
        </Text>
      </Row>

      <SectionHead title="Подпапки" action="+ подпапка" onAction={() => onEditFolder({ parentId: s.id })} />
      {subs.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          {subs.map((x) => (
            <FolderTile key={x.id} s={x} onPress={() => onOpen(x.id)} />
          ))}
        </View>
      ) : (
        <Text style={T.small}>Пока нет.</Text>
      )}

      <SectionHead title="Списки" action="+ список" onAction={() => setPicking(!picking)} />
      {picking ? (
        <View style={{ marginBottom: 10 }}>
          <Text style={[T.small, { marginBottom: 6 }]}>Выбери готовый (пункты потом можно менять) или пустой:</Text>
          <Chips>
            {LIST_TEMPLATES.map((tpl) => (
              <Chip
                key={tpl.title}
                label={`${tpl.emoji} ${tpl.title}`}
                onPress={() => {
                  const title = tpl.title === 'Пустой список' ? newName.trim() || 'Новый список' : tpl.title;
                  let id = '';
                  update((d) => {
                    const r = addChecklist(d, s.id, title, tpl.points, today);
                    id = r.id;
                    return r.data;
                  });
                  setJustMade(id);
                  setPicking(false);
                  setNewName('');
                }}
              />
            ))}
          </Chips>
          <Row>
            <Input value={newName} onChangeText={setNewName} placeholder="Или своё название: Летняя одежда" style={{ flex: 1, marginRight: 8 }} />
            <Button
              title="Создать"
              disabled={!newName.trim()}
              onPress={() => {
                let id = '';
                update((d) => {
                  const r = addChecklist(d, s.id, newName.trim(), [], today);
                  id = r.id;
                  return r.data;
                });
                setJustMade(id);
                setPicking(false);
                setNewName('');
              }}
            />
          </Row>
        </View>
      ) : null}
      {lists.length ? (
        lists.map((l) => <Checklist key={l.id} list={l} startOpen={l.id === justMade || lists.length === 1} onEditTask={(t) => onEditTask({ task: t })} />)
      ) : !picking ? (
        <Text style={T.small}>Косметичка, аптечка, чемодан: пункты с галочками.</Text>
      ) : null}

      <SectionHead title="Цели" action="+ цель" onAction={() => onNewGoal({ sphereId: s.id })} />
      {goals.length ? (
        goals.map((g, i) => <Sticky key={g.id} data={data} goal={g} index={i} today={today} onPress={() => onOpenGoal(g.id)} wide />)
      ) : (
        <Text style={T.small}>Пока нет.</Text>
      )}

      <SectionHead title="Дела" action="+ дело" onAction={() => onEditTask({ sphereId: s.id, date: null })} />
      {tasks.length ? (
        <Card style={{ paddingVertical: 2 }}>
          {tasks.map((t, i) => (
            <TaskRow key={t.id} t={t} first={i === 0} onEdit={() => onEditTask({ task: t })} />
          ))}
        </Card>
      ) : (
        <Text style={T.small}>Пока нет. Самое срочное всегда сверху.</Text>
      )}

      <SectionHead title="Записи" action="+ запись" onAction={() => onEditTask({ sphereId: s.id, kind: 'note' })} />
      {notes.length ? (
        notes.map((t) => <NoteCard key={t.id} t={t} onEdit={() => onEditTask({ task: t })} />)
      ) : (
        <Text style={T.small}>Паспорт, бронь, договор: текст, фото, дата.</Text>
      )}
    </ScrollView>
  );
}
