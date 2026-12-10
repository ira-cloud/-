import React from 'react';
import { Text, View } from 'react-native';
import { ancestry, childrenOf } from '../engine/tree';
import { useStore } from '../store/Store';
import { Chip, Chips, T } from './kit';

/** Pick a folder, then (if it has them) a subfolder, level by level. */
export function FolderPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { data } = useStore();
  const path = ancestry(data, value).map((s) => s.id);
  const levels: { parent: string | null; selected: string | undefined }[] = [{ parent: null, selected: path[0] }];
  for (let i = 0; i < path.length; i++) {
    if (childrenOf(data, path[i]).length) levels.push({ parent: path[i], selected: path[i + 1] });
  }
  return (
    <View>
      {levels.map((lv, i) => (
        <View key={lv.parent ?? 'top'}>
          {i > 0 ? <Text style={[T.small, { marginBottom: 6 }]}>Подпапка (необязательно):</Text> : null}
          <Chips>
            {childrenOf(data, lv.parent).map((s) => (
              <Chip key={s.id} label={`${s.emoji} ${s.name}`} color={s.color} active={s.id === lv.selected} onPress={() => onChange(s.id === lv.selected && lv.parent ? lv.parent : s.id)} />
            ))}
          </Chips>
        </View>
      ))}
    </View>
  );
}
