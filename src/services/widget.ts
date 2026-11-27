import { Platform } from 'react-native';
import type { AppData } from '../model/types';
import { toISO } from '../engine/dates';
import { buildSnapshot } from '../engine/widget';

/** Must match app.json ios.entitlements and targets/widget/Widget.swift. */
export const APP_GROUP = 'group.com.iracloud.orientir';
export const SNAPSHOT_KEY = 'snapshot';

/** Writes what the home-screen widget shows and asks iOS to redraw it. No-op outside an iOS build. */
export function syncWidget(data: AppData): void {
  if (Platform.OS !== 'ios') return;
  try {
    // required lazily: the native module only exists in a real iOS build, not in Expo Go
    const { ExtensionStorage } = require('@bacons/apple-targets');
    const now = new Date();
    const storage = new ExtensionStorage(APP_GROUP);
    storage.set(SNAPSHOT_KEY, JSON.stringify(buildSnapshot(data, toISO(now), now)));
    ExtensionStorage.reloadWidget();
  } catch (e) {
    console.warn('widget sync skipped', e);
  }
}

/** Key the widget's checkboxes append to: JSON [{ id, day, done }]. Must match Widget.swift. */
export const MARKS_KEY = 'widgetMarks';

/** Takes the checkmarks made in the widget since the last launch and clears them. */
export function takeWidgetMarks(): { id: string; day: string; done: boolean }[] {
  if (Platform.OS !== 'ios') return [];
  try {
    const { ExtensionStorage } = require('@bacons/apple-targets');
    const storage = new ExtensionStorage(APP_GROUP);
    const raw: string | null = storage.get(MARKS_KEY);
    if (!raw) return [];
    storage.remove(MARKS_KEY);
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((m) => m && typeof m.id === 'string' && typeof m.day === 'string') : [];
  } catch {
    return [];
  }
}
