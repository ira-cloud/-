import React, { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { deletePhoto, getPhoto, pickPhotos, photosSupported } from '../services/photos';
import { confirmAction } from './dialog';
import { C, T } from './kit';

function usePhoto(id: string) {
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    getPhoto(id).then((u) => alive && setUri(u));
    return () => {
      alive = false;
    };
  }, [id]);
  return uri;
}

function Thumb({ id, size, onPress }: { id: string; size: number; onPress: () => void }) {
  const uri = usePhoto(id);
  return (
    <Pressable onPress={onPress} accessibilityLabel="Открыть фото" style={{ marginRight: 8 }}>
      {uri ? (
        <Image source={{ uri }} style={{ width: size, height: size, borderRadius: 10, backgroundColor: C.line }} />
      ) : (
        <View style={{ width: size, height: size, borderRadius: 10, backgroundColor: C.line }} />
      )}
    </Pressable>
  );
}

function Viewer({ id, onClose, onDelete }: { id: string; onClose: () => void; onDelete?: () => void }) {
  const uri = usePhoto(id);
  return (
    <Modal visible animationType="fade" transparent onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center' }}>
        {uri ? <Image source={{ uri }} resizeMode="contain" style={{ width: '100%', height: '80%' }} /> : null}
        <View style={{ position: 'absolute', top: 50, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' }}>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={{ color: '#fff', fontSize: 17, fontWeight: '600' }}>Закрыть</Text>
          </Pressable>
          {onDelete ? (
            <Pressable onPress={() => confirmAction('Удалить фото?', '', 'Удалить', onDelete)} hitSlop={12}>
              <Text style={{ color: '#ff8a80', fontSize: 17, fontWeight: '600' }}>Удалить</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

/** A row of photos with "+ Фото". Without onChange it only shows them. */
export function PhotoStrip({ ids, onChange, size = 72 }: { ids: string[]; onChange?: (ids: string[]) => void; size?: number }) {
  const [open, setOpen] = useState<string | null>(null);
  if (!photosSupported && !ids.length) return null;
  return (
    <>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center' }}>
        {ids.map((id) => (
          <Thumb key={id} id={id} size={size} onPress={() => setOpen(id)} />
        ))}
        {onChange && photosSupported ? (
          <Pressable
            onPress={async () => {
              const added = await pickPhotos();
              if (added.length) onChange([...ids, ...added]);
            }}
            accessibilityRole="button"
            style={{
              width: size,
              height: size,
              borderRadius: 10,
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: C.faint,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 22, color: C.muted }}>＋</Text>
            <Text style={[T.small, { fontSize: 11 }]}>Фото</Text>
          </Pressable>
        ) : null}
      </ScrollView>
      {open ? (
        <Viewer
          id={open}
          onClose={() => setOpen(null)}
          onDelete={
            onChange
              ? () => {
                  deletePhoto(open);
                  onChange(ids.filter((x) => x !== open));
                  setOpen(null);
                }
              : undefined
          }
        />
      ) : null}
    </>
  );
}
