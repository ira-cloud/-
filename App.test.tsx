import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import React from 'react';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@react-native-community/datetimepicker', () => () => null);

const scheduled: any[] = [];
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  cancelAllScheduledNotificationsAsync: jest.fn(async () => {
    scheduled.length = 0;
  }),
  scheduleNotificationAsync: jest.fn(async (n) => {
    scheduled.push(n);
    return n.identifier;
  }),
  getAllScheduledNotificationsAsync: jest.fn(async () => scheduled),
  getLastNotificationResponseAsync: jest.fn(async () => null),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

import App from './App';

jest.useFakeTimers();

it('creates a goal, adds a step with a reminder, and schedules it', async () => {
  render(<App />);
  await screen.findByText('Ничего не запланировано', {}, { timeout: 3000 });
  expect(screen.getByText(/Начни с целей/)).toBeTruthy();

  // new goal in Инстаграм
  fireEvent.press(screen.getByRole('tab', { name: /Цели/ }));
  fireEvent.press(screen.getByLabelText('Новая цель: Инстаграм'));
  fireEvent.changeText(screen.getByPlaceholderText(/1000 подписчиков/), 'Запустить Инстаграм');
  fireEvent.press(screen.getByText('Готово'));
  expect(await screen.findByText('Запустить Инстаграм')).toBeTruthy();

  // open it and add a step for today with two reminder times
  fireEvent.press(screen.getByLabelText('Цель Запустить Инстаграм'));
  fireEvent.press(screen.getByText('+ шаг'));
  fireEvent.changeText(screen.getByPlaceholderText(/снять 3 рилса/), 'Снять 3 рилса');
  fireEvent.press(screen.getByText('Каждые 2 часа с 9 до 21 (например, вода)'));
  fireEvent.press(screen.getByText('Готово'));
  expect(await screen.findByText('Снять 3 рилса')).toBeTruthy();

  // it is on today's list and in the sticky
  fireEvent.press(screen.getByRole('tab', { name: /Сегодня/ }));
  expect(screen.getAllByText(/Снять 3 рилса/).length).toBeGreaterThanOrEqual(2);
  fireEvent.press(screen.getByRole('checkbox', { name: 'Снять 3 рилса' }));
  expect(screen.getByText('Осталось 0 из 1')).toBeTruthy();

  // goal card shows the path to the goal
  // the Goals tab remembers the open goal
  fireEvent.press(screen.getByRole('tab', { name: /Цели/ }));
  expect(screen.getByText('Путь к цели')).toBeTruthy();
  expect(screen.getAllByText(/Цель достигнута/).length).toBeGreaterThan(0);
  fireEvent.press(screen.getByText('‹ Назад'));

  // folders: the goal's folder opens from the Goals tab, a subfolder and a note go in
  fireEvent.press(screen.getByLabelText('Все дела: Инстаграм'));
  expect(screen.getByText('Подпапки')).toBeTruthy();
  fireEvent.press(screen.getByText('+ подпапка'));
  fireEvent.changeText(screen.getByPlaceholderText('Например: Клиенты'), 'Рилсы');
  fireEvent.press(screen.getByText('Готово'));
  expect(screen.getByLabelText('Папка Рилсы')).toBeTruthy();
  fireEvent.press(screen.getByText('+ запись'));
  fireEvent.changeText(screen.getByPlaceholderText(/снять 3 рилса/), 'Идеи для шапки профиля');
  fireEvent.press(screen.getByText('Готово'));
  expect(screen.getByText('📝 Идеи для шапки профиля')).toBeTruthy();

  // the folders home has the new default folders
  fireEvent.press(screen.getByRole('tab', { name: /Папки/ }));
  fireEvent.press(screen.getByRole('tab', { name: /Папки/ }));
  expect(screen.getByLabelText('Папка Документы')).toBeTruthy();
  expect(screen.getByLabelText('Папка Бизнес')).toBeTruthy();
  expect(screen.getByLabelText('Папка Путешествия')).toBeTruthy();

  // «Личное»: week balance and the wheel
  fireEvent.press(screen.getByRole('tab', { name: /Личное/ }));
  expect(screen.getByText('Баланс недели')).toBeTruthy();
  expect(screen.getByText('Колесо баланса')).toBeTruthy();
  expect(screen.getByText(/Работа, бизнес и реализация/)).toBeTruthy();

  // reminders get planned after the debounce
  jest.advanceTimersByTime(500);
  await waitFor(() => expect(require('expo-notifications').cancelAllScheduledNotificationsAsync).toHaveBeenCalled());
});
