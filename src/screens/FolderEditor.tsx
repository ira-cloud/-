import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Sphere, WheelKey } from '../model/types';
import { WHEEL } from '../model/wheel';
import { folderPath } from '../engine/tree';
import { deleteSphere, newFolder, upsertSphere } from '../store/actions';
import { useStore } from '../store/Store';
import { confirmAction, notice } from '../ui/dialog';
import { Button, C, Chip, Chips, Field, Input, Row, Sheet, T } from '../ui/kit';

export const FOLDER_COLORS = ['#E1306C', '#8D6E63', '#7E57C2', '#43A047', '#EC8FB5', '#26A69A', '#1E88E5', '#F4B400', '#D9776B', '#78909C', '#5C6BC0', '#2E7D6B', '#0097A7'];
const EMOJIS = ['📁', '📄', '💼', '✈️', '🏠', '💚', '✨', '🎨', '📸', '📚', '💰', '🤍', '🧳', '🛒', '🚗', '🐾', '👶', '🎁', '🍽️', '🏋️', '🧘', '💡', '⭐️', '🎯'];

/** What to edit: an existing folder, or a new one inside parentId (null = top level). */
export type FolderDraft = { folder: Sphere } | { parentId: string | null };

export function FolderEditor({ draft, onClose, onCreated, onDeleted }: { draft: FolderDraft | null; onClose: () => void; onCreated?: (id: string) => void; onDeleted?: () => void }) {
  const { data, update } = useStore();
  const editing = draft && 'folder' in draft ? draft.folder : null;
  const parentId = editing ? editing.parentId : draft && 'parentId' in draft ? draft.parentId : null;
  const parent = parentId ? data.spheres.find((s) => s.id === parentId) : null;
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('📁');
  const [color, setColor] = useState(FOLDER_COLORS[0]);
  const [wheel, setWheel] = useState<WheelKey | null>(null);

  useEffect(() => {
    if (!draft) return;
    setName(editing?.name ?? '');
    setEmoji(editing?.emoji ?? parent?.emoji ?? '📁');
    setColor(editing?.color ?? parent?.color ?? FOLDER_COLORS[data.spheres.length % FOLDER_COLORS.length]);
    setWheel(editing?.wheel ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  const used = !!editing && (data.goals.some((g) => g.sphereId === editing.id) || data.tasks.some((t) => t.sphereId === editing.id) || data.spheres.some((s) => s.parentId === editing.id));

  const save = () => {
    const look = { emoji: emoji.trim() || '📁', color };
    if (editing) {
      update((d) => upsertSphere(d, { ...editing, name: name.trim(), ...look, wheel }));
    } else {
      let created = '';
      update((d) => {
        const r = newFolder(d, name.trim(), parentId, look);
        created = r.id;
        return { ...r.data, spheres: r.data.spheres.map((s) => (s.id === r.id ? { ...s, wheel } : s)) };
      });
      onCreated?.(created);
    }
    onClose();
  };

  return (
    <Sheet
      visible={!!draft}
      title={editing ? (editing.parentId ? 'Подпапка' : 'Папка') : parentId ? 'Новая подпапка' : 'Новая папка'}
      onClose={onClose}
      onSave={save}
      canSave={!!name.trim()}
    >
      {parent ? <Text style={[T.small, { marginBottom: 12 }]}>Внутри папки: {folderPath(data, parent.id)}</Text> : null}
      <Field label="Название">
        <Input value={name} onChangeText={setName} placeholder={parentId ? 'Например: Клиенты' : 'Например: Документы'} autoFocus={!editing} />
      </Field>
      <Field label="Значок">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {EMOJIS.map((e) => (
            <Pressable
              key={e}
              onPress={() => setEmoji(e)}
              accessibilityLabel={`Значок ${e}`}
              style={{ width: 42, height: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 6, marginBottom: 6, backgroundColor: emoji === e ? C.accentSoft : C.card, borderWidth: 1, borderColor: emoji === e ? C.accent : C.line }}
            >
              <Text style={{ fontSize: 20 }}>{e}</Text>
            </Pressable>
          ))}
        </View>
        <Row>
          <Text style={[T.small, { marginRight: 8 }]}>или свой:</Text>
          <Input value={emoji} onChangeText={setEmoji} maxLength={4} style={{ width: 70, fontSize: 20, textAlign: 'center' }} />
        </Row>
      </Field>
      <Field label="Цвет">
        <Row style={{ flexWrap: 'wrap' }}>
          {FOLDER_COLORS.map((c) => (
            <Pressable
              key={c}
              onPress={() => setColor(c)}
              accessibilityLabel={`Цвет ${c}`}
              style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c, marginRight: 10, marginBottom: 10, borderWidth: 3, borderColor: c === color ? C.ink : 'transparent' }}
            />
          ))}
        </Row>
      </Field>
      <Field label="Сфера колеса баланса">
        <Chips>
          <Chip label={parentId ? 'Как у папки выше' : 'Не считать'} active={!wheel} onPress={() => setWheel(null)} />
          {WHEEL.map((w, i) => (
            <Chip key={w.key} label={`${i + 1}. ${w.short}`} active={wheel === w.key} onPress={() => setWheel(w.key)} />
          ))}
        </Chips>
        <Text style={T.small}>Дела этой папки будут считаться в «Балансе недели».</Text>
      </Field>
      {editing ? (
        <Button
          title={editing.parentId ? 'Удалить подпапку' : 'Удалить папку'}
          kind="danger"
          onPress={() =>
            used
              ? notice('Нельзя удалить', 'В папке есть дела, записи, цели или подпапки. Сначала перенеси или удали их.')
              : confirmAction('Удалить папку?', editing.name, 'Удалить', () => {
                  update((d) => deleteSphere(d, editing.id));
                  onClose();
                  onDeleted?.();
                })
          }
        />
      ) : null}
    </Sheet>
  );
}
