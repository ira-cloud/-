import * as Notifications from 'expo-notifications';
import { confirmAction, notice } from '../ui/dialog';
import { WebSettings } from './WebTools';
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import type { Sphere } from '../model/types';
import { planNotifications } from '../engine/schedule';
import { deleteSphere, newId, upsertSphere } from '../store/actions';
import { useStore } from '../store/Store';
import { ensurePermission } from '../services/notifications';
import { Button, C, Card, Chip, Chips, Field, Input, Row, Sheet, T, TimePick } from '../ui/kit';
import { WHEEL } from '../model/wheel';
import type { WheelKey } from '../model/types';

const COLORS = ['#E1306C', '#8D6E63', '#7E57C2', '#43A047', '#EC8FB5', '#26A69A', '#1E88E5', '#F4B400', '#D9776B', '#78909C'];

export function SettingsScreen() {
  const { data, update, resync } = useStore();
  const st = data.settings;
  const [perm, setPerm] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');
  const [sphere, setSphere] = useState<Sphere | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    Notifications.getPermissionsAsync().then((p) => setPerm(p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied'));
  }, []);

  const set = (patch: Partial<typeof st>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  const upcoming = planNotifications(data, new Date()).length;

  const askPermission = async () => {
    if (perm === 'denied') return Linking.openSettings();
    const ok = await ensurePermission();
    setPerm(ok ? 'granted' : 'denied');
    if (ok) resync();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
      <Text style={[T.h1, { marginBottom: 16 }]}>Настройки</Text>

      {Platform.OS === 'web' ? (
        <WebSettings />
      ) : (
        <>
      <Text style={[T.label, { marginBottom: 8 }]}>Уведомления</Text>
      <Card style={{ marginBottom: 20 }}>
        {perm !== 'granted' ? (
          <View style={{ marginBottom: 12 }}>
            <Text style={[T.body, { marginBottom: 8 }]}>Без разрешения напоминания не придут.</Text>
            <Button title={perm === 'denied' ? 'Открыть настройки iPhone' : 'Разрешить уведомления'} onPress={askPermission} />
          </View>
        ) : (
          <Text style={[T.small, { marginBottom: 12 }]}>Включены. Запланировано на ближайшую неделю: {upcoming}.</Text>
        )}

        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={T.body}>☀️ Утренний план</Text>
            <Text style={T.small}>Что сегодня сделать по целям</Text>
          </View>
          <Switch value={st.morningOn} onValueChange={(v) => set({ morningOn: v })} />
        </Row>
        {st.morningOn ? <TimePick value={st.morningTime} onChange={(v) => set({ morningTime: v })} /> : null}

        <Row style={{ justifyContent: 'space-between', marginTop: 16 }}>
          <View style={{ flex: 1 }}>
            <Text style={T.body}>🌙 Вечерняя проверка</Text>
            <Text style={T.small}>Что осталось не отмечено</Text>
          </View>
          <Switch value={st.eveningOn} onValueChange={(v) => set({ eveningOn: v })} />
        </Row>
        {st.eveningOn ? <TimePick value={st.eveningTime} onChange={(v) => set({ eveningTime: v })} /> : null}

        <Row style={{ justifyContent: 'space-between', marginTop: 16 }}>
          <View style={{ flex: 1 }}>
            <Text style={T.body}>🔔 Напоминать о забытых целях</Text>
            <Text style={T.small}>Если по цели давно не было шагов</Text>
          </View>
          <Switch value={st.nudgesOn} onValueChange={(v) => set({ nudgesOn: v })} />
        </Row>
      </Card>

        </>
      )}

      <Text style={[T.label, { marginBottom: 8 }]}>Сферы жизни</Text>
      <Card style={{ marginBottom: 20, paddingVertical: 4 }}>
        {data.spheres
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((s, i) => (
            <Pressable key={s.id} onPress={() => setSphere(s)} style={{ paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
              <Row>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.color, marginRight: 10 }} />
                <Text style={[T.body, { flex: 1 }]}>
                  {s.emoji} {s.name}
                </Text>
                <Text style={{ color: C.faint }}>›</Text>
              </Row>
            </Pressable>
          ))}
        <Pressable
          onPress={() => setSphere({ id: newId('s'), name: '', emoji: '⭐️', color: COLORS[data.spheres.length % COLORS.length], order: data.spheres.length, wheel: null, tabs: [] })}
          style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: C.line }}
        >
          <Text style={{ color: C.accent, fontWeight: '700' }}>+ сфера</Text>
        </Pressable>
      </Card>

      {Platform.OS !== 'web' ? (
        <>
      <Text style={[T.label, { marginBottom: 8 }]}>Стикеры на экране</Text>
      <Card>
        <Text style={[T.body, { lineHeight: 22 }]}>
          1. Долго нажми на пустое место экрана «Домой» → «Изменить» → «Добавить виджет».{'\n'}
          2. Найди «СКР». «Мой день» — большой список: важное, дела, второстепенное, сделанное. Галочки ставятся прямо на экране.{'\n'}
          3. «Путь к цели» — точка А → Б и «Вы здесь», в большом размере ещё график план/факт. «Стикеры целей» и «Колесо баланса» — для закреплённых целей и 12 сфер.{'\n'}
          4. «Сегодня» — для экрана блокировки.{'\n'}
          На стикеры попадают цели с 📌.
        </Text>
      </Card>

        </>
      ) : null}

      <Text style={[T.label, { marginBottom: 8, marginTop: 20 }]}>Сообщения без нажатий</Text>
      <Card>
        <Text style={[T.body, { lineHeight: 22 }]}>
          iPhone не даёт приложениям отправлять SMS самим: СКР готовит текст и в нужное время открывает его, последнее «Отправить» за тобой.{'\n\n'}
          Если сообщение должно уйти совсем само (например, поздравление в 9:00):{'\n'}
          1. Открой «Команды» → «Автоматизация» → «+» → «Время суток».{'\n'}
          2. Выбери время и дату, нажми «Запускать сразу».{'\n'}
          3. Действие «Отправить сообщение»: вставь текст и получателя из СКР.
        </Text>
      </Card>

      <SphereEditor sphere={sphere} onClose={() => setSphere(null)} />
    </ScrollView>
  );
}

function SphereEditor({ sphere, onClose }: { sphere: Sphere | null; onClose: () => void }) {
  const { data, update } = useStore();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [wheel, setWheelKey] = useState<WheelKey | null>(null);
  useEffect(() => {
    if (!sphere) return;
    setName(sphere.name);
    setEmoji(sphere.emoji);
    setColor(sphere.color);
    setWheelKey(sphere.wheel);
  }, [sphere]);
  const exists = !!sphere && data.spheres.some((s) => s.id === sphere.id);
  const used = !!sphere && (data.goals.some((g) => g.sphereId === sphere.id) || data.tasks.some((t) => t.sphereId === sphere.id));

  return (
    <Sheet
      visible={!!sphere}
      title={exists ? 'Сфера' : 'Новая сфера'}
      onClose={onClose}
      canSave={!!name.trim()}
      onSave={() => {
        update((d) => upsertSphere(d, { ...sphere!, name: name.trim(), emoji: emoji.trim() || '•', color, wheel }));
        onClose();
      }}
    >
      <Field label="Название">
        <Input value={name} onChangeText={setName} placeholder="Например: Путешествия" />
      </Field>
      <Field label="Эмодзи">
        <Input value={emoji} onChangeText={setEmoji} maxLength={4} style={{ width: 80, fontSize: 24, textAlign: 'center' }} />
      </Field>
      <Field label="Цвет">
        <Row style={{ flexWrap: 'wrap' }}>
          {COLORS.map((c) => (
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
          <Chip label="Не считать" active={!wheel} onPress={() => setWheelKey(null)} />
          {WHEEL.map((w, i) => (
            <Chip key={w.key} label={`${i + 1}. ${w.short}`} active={wheel === w.key} onPress={() => setWheelKey(w.key)} />
          ))}
        </Chips>
        <Text style={T.small}>Дела этой сферы будут считаться в «Балансе недели».</Text>
      </Field>
      {exists ? (
        <Button
          title="Удалить сферу"
          kind="danger"
          onPress={() =>
            used
              ? notice('Нельзя удалить', 'В сфере есть цели или дела. Сначала перенеси или удали их.')
              : confirmAction('Удалить сферу?', name, 'Удалить', () => {
                  update((d) => deleteSphere(d, sphere!.id));
                  onClose();
                })
          }
        />
      ) : null}
    </Sheet>
  );
}
