import * as Notifications from 'expo-notifications';
import { WebSettings } from './WebTools';
import React, { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { planNotifications } from '../engine/schedule';
import { useStore } from '../store/Store';
import { ensurePermission } from '../services/notifications';
import { Button, C, Card, Chip, Chips, Field, Input, Row, Sheet, T, TimePick } from '../ui/kit';


export function SettingsScreen() {
  const { data, update, resync } = useStore();
  const st = data.settings;
  const [perm, setPerm] = useState<'granted' | 'denied' | 'undetermined'>('undetermined');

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

    </ScrollView>
  );
}
