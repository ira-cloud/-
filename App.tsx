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
import { UrgentScreen } from './src/screens/UrgentScreen';
import { FolderScreen, FoldersHome } from './src/screens/FolderScreens';
import { FolderDraft, FolderEditor } from './src/screens/FolderEditor';
import { ensurePermission } from './src/services/notifications';
import { StoreProvider, useStore } from './src/store/Store';
import { sendPrepared } from './src/services/send';
import { applyWidgetMarks } from './src/store/actions';
import { toISO } from './src/engine/dates';
import { C } from './src/ui/kit';

type Tab = 'today' | 'urgent' | 'folders' | 'goals' | 'personal';

function Main() {
  const { data, ready, resync, update } = useStore();
  // a prepared message to open once data is loaded (from a reminder tap or the widget)
  const [sendId, setSendId] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('today');
  const [goalId, setGoalId] = useState<string | null>(null);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [folderDraft, setFolderDraft] = useState<FolderDraft | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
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
    setSettingsOpen(false);
    setTab('goals');
    setGoalId(id);
  };

  const openFolder = (id: string | null) => {
    setSettingsOpen(false);
    setTab('folders');
    setFolderId(id);
  };

  const parentOf = (id: string) => data.spheres.find((s) => s.id === id)?.parentId ?? null;

  const plus = () => {
    if (tab === 'folders' && folderId) setTaskDraft({ sphereId: folderId, date: null });
    else if (tab === 'folders') setFolderDraft({ parentId: null });
    else if (tab === 'goals' && !goalId) setGoalDraft({});
    else if (goalId && tab === 'goals') setTaskDraft({ goalId });
    else setTaskDraft({});
  };

  // the gear sits on the top screens; detail screens have «Изменить» there
  const atRoot = !settingsOpen && !(tab === 'folders' && folderId) && !(tab === 'goals' && goalId);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        {settingsOpen ? (
          <View style={{ flex: 1 }}>
            <Pressable onPress={() => setSettingsOpen(false)} hitSlop={10} style={{ paddingHorizontal: 16, paddingTop: 10 }}>
              <Text style={{ color: C.accent, fontSize: 16 }}>‹ Назад</Text>
            </Pressable>
            <SettingsScreen />
          </View>
        ) : (
          <>
            {tab === 'today' ? <TodayScreen onEditTask={setTaskDraft} onOpenGoal={openGoal} /> : null}
            {tab === 'urgent' ? <UrgentScreen onEditTask={setTaskDraft} /> : null}
            {tab === 'folders' && !folderId ? <FoldersHome onOpen={setFolderId} onNewFolder={() => setFolderDraft({ parentId: null })} /> : null}
            {tab === 'folders' && folderId ? (
              <FolderScreen
                folderId={folderId}
                onOpen={setFolderId}
                onBack={() => setFolderId(parentOf(folderId))}
                onEditTask={setTaskDraft}
                onEditFolder={setFolderDraft}
                onNewGoal={setGoalDraft}
                onOpenGoal={openGoal}
              />
            ) : null}
            {tab === 'goals' && !goalId ? <GoalsScreen onOpenGoal={setGoalId} onNewGoal={setGoalDraft} onOpenSphere={openFolder} /> : null}
            {tab === 'goals' && goalId ? (
              <GoalScreen goalId={goalId} onBack={() => setGoalId(null)} onEditGoal={setGoalDraft} onEditTask={setTaskDraft} />
            ) : null}
            {tab === 'personal' ? <PersonalScreen onEditTask={setTaskDraft} /> : null}
          </>
        )}
        {atRoot ? (
          <Pressable
            onPress={() => setSettingsOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Настройки"
            hitSlop={8}
            style={{ position: 'absolute', top: insets.top + 8, right: 14, width: 40, height: 40, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontSize: 18 }}>⚙️</Text>
          </Pressable>
        ) : null}
      </SafeAreaView>

      {!settingsOpen ? (
        <Pressable
          onPress={plus}
          accessibilityRole="button"
          accessibilityLabel={tab === 'folders' && !folderId ? 'Новая папка' : tab === 'goals' && !goalId ? 'Новая цель' : 'Новое дело'}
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
            ['urgent', '🔥', 'Срочное'],
            ['folders', '📁', 'Папки'],
            ['goals', '🎯', 'Цели'],
            ['personal', '⚖️', 'Личное'],
          ] as [Tab, string, string][]
        ).map(([k, icon, label]) => (
          <Pressable
            key={k}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === k }}
            onPress={() => {
              // tapping the open tab again goes back to its top
              if (tab === k && k === 'goals') setGoalId(null);
              if (tab === k && k === 'folders') setFolderId(null);
              setSettingsOpen(false);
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
      <FolderEditor
        draft={folderDraft}
        onClose={() => setFolderDraft(null)}
        onCreated={(id) => {
          // a new top-level folder opens right away
          if (folderDraft && 'parentId' in folderDraft && folderDraft.parentId === null) openFolder(id);
        }}
        onDeleted={() => folderId && setFolderId(parentOf(folderId))}
      />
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
