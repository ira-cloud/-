import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import type { AppData } from '../model/types';
import { planNotifications } from '../engine/schedule';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return asked.granted;
}

let running: Promise<void> = Promise.resolve();

/**
 * Cancels everything and schedules the fresh plan. Calls are queued so two quick edits
 * never interleave and leave duplicates behind.
 */
export function syncNotifications(data: AppData): Promise<void> {
  running = running.then(async () => {
    if (Platform.OS === 'web') return;
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    const plan = planNotifications(data, new Date());
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const n of plan) {
      await Notifications.scheduleNotificationAsync({
        identifier: n.id.slice(0, 200),
        content: {
          title: n.title,
          body: n.body,
          data: { kind: n.kind, ...n.ref },
          sound: 'default',
          // alarms, calls and 🔥 tasks come through Focus modes (needs the time-sensitive entitlement in app.json)
          interruptionLevel: n.urgent ? 'timeSensitive' : 'active',
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.date },
      });
    }
  }).catch((e) => console.warn('notifications sync failed', e));
  return running;
}

export const scheduledCount = async () => (await Notifications.getAllScheduledNotificationsAsync()).length;
