import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GoalEditor, GoalDraft } from './src/screens/GoalEditor';
import { GoalScreen } from './src/screens/GoalScreen';
import { GoalsScreen } from './src/screens/GoalsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TaskDraft, TaskEditor } from './src/screens/TaskEditor';
import { TodayScreen } from './src/screens/TodayScreen';
import { ensurePermission } from './src/services/notifications';
import { StoreProvider, useStore } from './src/store/Store';
import { C } from './src/ui/kit';

type Tab = 'today' | 'goals' | 'settings';

function Main() {
  const { ready, resync } = useStore();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('today');
  const [goalId, setGoalId] = useState<string | null>(null);
  const [taskDraft, setTaskDraft] = useState<TaskDraft | null>(null);
  const [goalDraft, setGoalDraft] = useState<GoalDraft | null>(null);

  // ask once on first launch, then plan the reminders
  useEffect(() => {
    ensurePermission().then((ok) => ok && resync());
  }, [resync]);

  // tapping a reminder about a goal opens that goal
  useEffect(() => {
    const open = (r: Notifications.NotificationResponse | null) => {
      const data = r?.notification.request.content.data;
      if (typeof data?.phone === 'string') {
        Linking.openURL(`tel:${data.phone.replace(/[^+\d]/g, '')}`).catch(() => {});
      }
      const g = data?.goalId;
      if (typeof g === 'string') {
        setTab('goals');
        setGoalId(g);
      } else if (r) {
        setTab('today');
        setGoalId(null);
      }
    };
    Notifications.getLastNotificationResponseAsync().then(open);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);

  // links from the widget: orientir://call?phone=…, orientir://today
  useEffect(() => {
    const handle = (url: string | null) => {
      if (!url) return;
      const phone = /[?&]phone=([^&]+)/.exec(url)?.[1];
      if (url.startsWith('orientir://call') && phone) {
        Linking.openURL(`tel:${decodeURIComponent(phone).replace(/[^+\d]/g, '')}`).catch(() => {});
      }
      setTab('today');
      setGoalId(null);
    };
    Linking.getInitialURL().then(handle);
    const sub = Linking.addEventListener('url', (e) => handle(e.url));
    return () => sub.remove();
  }, []);

  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>
        <ActivityIndicator color={C.accent} />
      </View>
    );
  }

  const openGoal = (id: string) => {
    setTab('goals');
    setGoalId(id);
  };

  const plus = () => {
    if (tab === 'goals' && !goalId) setGoalDraft({});
    else if (goalId && tab === 'goals') setTaskDraft({ goalId });
    else setTaskDraft({});
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        {tab === 'today' ? <TodayScreen onEditTask={setTaskDraft} onOpenGoal={openGoal} /> : null}
        {tab === 'goals' && !goalId ? <GoalsScreen onOpenGoal={setGoalId} onNewGoal={setGoalDraft} /> : null}
        {tab === 'goals' && goalId ? (
          <GoalScreen goalId={goalId} onBack={() => setGoalId(null)} onEditGoal={setGoalDraft} onEditTask={setTaskDraft} />
        ) : null}
        {tab === 'settings' ? <SettingsScreen /> : null}
      </SafeAreaView>

      {tab !== 'settings' ? (
        <Pressable
          onPress={plus}
          accessibilityRole="button"
          accessibilityLabel={tab === 'goals' && !goalId ? 'Новая цель' : 'Новое дело'}
          style={({ pressed }) => ({
            position: 'absolute',
            right: 20,
            bottom: insets.bottom + 76,
            width: 60,
            height: 60,
            borderRadius: 30,
            backgroundColor: C.accent,
            alignItems: 'center',
            justifyContent: 'center',
            shadowColor: '#000',
            shadowOpacity: 0.2,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 4 },
            transform: [{ scale: pressed ? 0.94 : 1 }],
          })}
        >
          <Text style={{ color: '#fff', fontSize: 32, lineHeight: 34, fontWeight: '300' }}>+</Text>
        </Pressable>
      ) : null}

      <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.card, paddingBottom: insets.bottom }}>
        {(
          [
            ['today', '☀️', 'Сегодня'],
            ['goals', '🎯', 'Цели'],
            ['settings', '⚙️', 'Настройки'],
          ] as [Tab, string, string][]
        ).map(([k, icon, label]) => (
          <Pressable
            key={k}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === k }}
            onPress={() => {
              if (tab === k && k === 'goals') setGoalId(null);
              setTab(k);
            }}
            style={{ flex: 1, alignItems: 'center', paddingVertical: 8 }}
          >
            <Text style={{ fontSize: 20, opacity: tab === k ? 1 : 0.45 }}>{icon}</Text>
            <Text style={{ fontSize: 11, marginTop: 2, color: tab === k ? C.ink : C.muted, fontWeight: tab === k ? '700' : '500' }}>{label}</Text>
          </Pressable>
        ))}
      </View>

      <TaskEditor draft={taskDraft} onClose={() => setTaskDraft(null)} />
      <GoalEditor draft={goalDraft} onClose={() => setGoalDraft(null)} onDeleted={() => setGoalId(null)} />
      <StatusBar style="dark" />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Main />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
