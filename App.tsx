import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GoalEditor, GoalDraft } from './src/screens/GoalEditor';
import { GoalScreen } from './src/screens/GoalScreen';
import { GoalsScreen } from './src/screens/GoalsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TaskDraft, TaskEditor } from './src/screens/TaskEditor';
import { TodayScreen } from './src/screens/TodayScreen';
import { PersonalScreen } from './src/screens/PersonalScreen';
import { FoldersScreen } from './src/screens/FoldersScreen';
import { SphereScreen } from './src/screens/SphereScreen';
import { ensurePermission } from './src/services/notifications';
import { StoreProvider, useStore } from './src/store/Store';
import { sendPrepared } from './src/services/send';
import { applyWidgetMarks } from './src/store/actions';
import { toISO } from './src/engine/dates';
import { C } from './src/ui/kit';

type Tab = 'today' | 'folders' | 'goals' | 'personal' | 'settings';

function Main() {
  const { data, ready, resync, update } = useStore();
  // a prepared message to open once data is loaded (from a reminder tap or the widget)
  const [sendId, setSendId] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('today');
  const [goalId, setGoalId] = useState<string | null>(null);
  const [sphereId, setSphereId] = useState<string | null>(null);
  const [taskDraft, setTaskDraft] = useState<TaskDraft | null>(null);
  const [goalDraft, setGoalDraft] = useState<GoalDraft | null>(null);

  // ask once on first launch, then plan the reminders
  useEffect(() => {
    if (Platform.OS === 'web') return; // the web version reminds through Apple Reminders instead
    ensurePermission().then((ok) => ok && resync());
  }, [resync]);

  // tapping a reminder about a goal opens that goal
  useEffect(() => {
    const open = (r: Notifications.NotificationResponse | null) => {
      const data = r?.notification.request.content.data;
      if (typeof data?.phone === 'string') {
        Linking.openURL(`tel:${data.phone.replace(/[^+\d]/g, '')}`).catch(() => {});
      }
      if (data?.send && typeof data.taskId === 'string') setSendId(data.taskId);
      const g = data?.goalId;
      if (typeof g === 'string') {
        setTab('goals');
        setGoalId(g);
      } else if (r) {
        setTab('today');
        setGoalId(null);
      }
    };
    if (Platform.OS === 'web') return;
    Notifications.getLastNotificationResponseAsync().then(open);
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, []);

  // links from the widget: skr://call?phone=…, skr://today
  useEffect(() => {
    const handle = (url: string | null) => {
      if (!url) return;
      const phone = /[?&]phone=([^&]+)/.exec(url)?.[1];
      const task = /[?&]task=([^&]+)/.exec(url)?.[1];
      if (url.startsWith('skr://send') && task) setSendId(decodeURIComponent(task));
      if (url.startsWith('skr://call') && phone) {
        Linking.openURL(`tel:${decodeURIComponent(phone).replace(/[^+\d]/g, '')}`).catch(() => {});
      }
      setTab(url.startsWith('skr://personal') ? 'personal' : 'today');
      setGoalId(null);
    };
    Linking.getInitialURL().then(handle);
    // web: a link from Apple Reminders like …#send-<taskId> opens the prepared message
    if (Platform.OS === 'web' && window.location.hash.startsWith('#send-')) {
      setSendId(decodeURIComponent(window.location.hash.slice(6)));
      history.replaceState(null, '', window.location.pathname);
    }
    const sub = Linking.addEventListener('url', (e) => handle(e.url));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!ready || !sendId) return;
    const t = data.tasks.find((x) => x.id === sendId);
    setSendId(null);
    if (!t || t.kind !== 'message') return;
    sendPrepared(t).then((sent) => {
      // mark done only if it isn't yet: a second send must not untick it
      if (sent) update((d) => applyWidgetMarks(d, [{ id: t.id, day: toISO(new Date()), done: true }]));
    });
  }, [ready, sendId, data.tasks, update]);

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
    if (tab === 'goals' && sphereId && !goalId) setTaskDraft({ sphereId, date: null });
    else if (tab === 'goals' && !goalId) setGoalDraft({});
    else if (goalId && tab === 'goals') setTaskDraft({ goalId });
    else setTaskDraft({});
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        {tab === 'today' ? <TodayScreen onEditTask={setTaskDraft} onOpenGoal={openGoal} /> : null}
        {tab === 'goals' && !goalId && !sphereId ? <GoalsScreen onOpenGoal={setGoalId} onNewGoal={setGoalDraft} onOpenSphere={setSphereId} /> : null}
        {tab === 'goals' && !goalId && sphereId ? <SphereScreen sphereId={sphereId} onBack={() => setSphereId(null)} onEditTask={setTaskDraft} /> : null}
        {tab === 'personal' ? <PersonalScreen onEditTask={setTaskDraft} /> : null}
        {tab === 'folders' ? <FoldersScreen onEditTask={setTaskDraft} /> : null}
        {tab === 'goals' && goalId ? (
          <GoalScreen goalId={goalId} onBack={() => setGoalId(null)} onEditGoal={setGoalDraft} onEditTask={setTaskDraft} />
        ) : null}
        {tab === 'settings' ? <SettingsScreen /> : null}
      </SafeAreaView>

      {tab !== 'settings' ? (
        <Pressable
          onPress={plus}
          accessibilityRole="button"
          accessibilityLabel={tab === 'goals' && !goalId && !sphereId ? 'Новая цель' : 'Новое дело'}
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
            ['folders', '📁', 'Папки'],
            ['goals', '🎯', 'Цели'],
            ['personal', '⚖️', 'Личное'],
            ['settings', '⚙️', 'Настройки'],
          ] as [Tab, string, string][]
        ).map(([k, icon, label]) => (
          <Pressable
            key={k}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === k }}
            onPress={() => {
              if (tab === k && k === 'goals') {
                setGoalId(null);
                setSphereId(null);
              }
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
