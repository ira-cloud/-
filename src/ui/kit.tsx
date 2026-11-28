import DateTimePicker from '@react-native-community/datetimepicker';
import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { at, fromISO, toISO } from '../engine/dates';

export const C = {
  bg: '#FBF7F0',
  card: '#FFFFFF',
  ink: '#2B2620',
  muted: '#8A8178',
  faint: '#B9B0A4',
  line: '#ECE4D8',
  accent: '#D9776B',
  accentSoft: '#F7E1DC',
  good: '#4E9A5B',
  warn: '#C0563F',
};

export const T = StyleSheet.create({
  h1: { fontSize: 30, fontWeight: '800', color: C.ink, letterSpacing: -0.5 },
  h2: { fontSize: 20, fontWeight: '700', color: C.ink },
  h3: { fontSize: 16, fontWeight: '700', color: C.ink },
  body: { fontSize: 16, color: C.ink },
  small: { fontSize: 13, color: C.muted },
  label: { fontSize: 13, fontWeight: '600', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.6 },
});

export function Button({
  title,
  onPress,
  kind = 'primary',
  style,
  disabled,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'ghost' | 'danger';
  style?: ViewStyle;
  disabled?: boolean;
}) {
  const bg = kind === 'primary' ? C.accent : 'transparent';
  const fg = kind === 'primary' ? '#fff' : kind === 'danger' ? C.warn : C.accent;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        { backgroundColor: bg, paddingVertical: 12, paddingHorizontal: 18, borderRadius: 14, alignItems: 'center', opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
        kind !== 'primary' && { borderWidth: 1, borderColor: kind === 'danger' ? C.warn : C.line },
        style,
      ]}
    >
      <Text style={{ color: fg, fontWeight: '700', fontSize: 16 }}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, active, onPress, color }: { label: string; active?: boolean; onPress: () => void; color?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      onPress={onPress}
      style={({ pressed }) => ({
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 999,
        marginRight: 8,
        marginBottom: 8,
        borderWidth: 1,
        borderColor: active ? color ?? C.accent : C.line,
        backgroundColor: active ? (color ?? C.accent) + '22' : C.card,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ color: active ? C.ink : C.muted, fontWeight: active ? '700' : '500' }}>{label}</Text>
    </Pressable>
  );
}

export const Chips = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{children}</View>;

export function Check({ done, onPress, color = C.accent, label }: { done: boolean; onPress: () => void; color?: string; label: string }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={label}
      hitSlop={10}
      onPress={onPress}
      style={{
        width: 26,
        height: 26,
        borderRadius: 13,
        borderWidth: 2,
        borderColor: done ? color : C.faint,
        backgroundColor: done ? color : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {done ? <Text style={{ color: '#fff', fontWeight: '900', fontSize: 14 }}>✓</Text> : null}
    </Pressable>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginBottom: 18 }}>
      <Text style={[T.label, { marginBottom: 8 }]}>{label}</Text>
      {children}
    </View>
  );
}

export function Input(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={C.faint}
      {...props}
      style={[
        // minWidth 0: a browser input otherwise refuses to shrink in a row and pushes the page sideways
        { backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.line, padding: 12, fontSize: 16, color: C.ink, minWidth: 0 },
        props.multiline && { minHeight: 80, textAlignVertical: 'top' },
        props.style,
      ]}
    />
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[]; onPress?: () => void }) {
  const base: ViewStyle = { backgroundColor: C.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: C.line };
  if (!onPress) return <View style={[base, style as ViewStyle]}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [base, style as ViewStyle, { opacity: pressed ? 0.8 : 1 }]}>
      {children}
    </Pressable>
  );
}

/** Full-height modal sheet with a title bar, cancel and save. */
export function Sheet({
  visible,
  title,
  onClose,
  onSave,
  saveLabel = 'Готово',
  canSave = true,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  onSave?: () => void;
  saveLabel?: string;
  canSave?: boolean;
  children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: C.line }}>
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={{ color: C.muted, fontSize: 16 }}>Отмена</Text>
          </Pressable>
          <Text style={T.h3}>{title}</Text>
          {onSave ? (
            <Pressable onPress={onSave} disabled={!canSave} hitSlop={10}>
              <Text style={{ color: canSave ? C.accent : C.faint, fontSize: 16, fontWeight: '700' }}>{saveLabel}</Text>
            </Pressable>
          ) : (
            <View style={{ width: 60 }} />
          )}
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Native iOS compact date picker; value is a local "YYYY-MM-DD". */
/** Browser date/time input for the web version (the native picker does not exist there). */
const webInput = (type: 'date' | 'time', value: string, onChange: (v: string) => void) =>
  React.createElement('input', {
    type,
    value,
    step: type === 'time' ? 300 : undefined,
    onChange: (e: { target: { value: string } }) => e.target.value && onChange(e.target.value),
    style: { fontSize: 16, padding: '8px 10px', borderRadius: 10, border: `1px solid ${C.line}`, background: C.card, color: C.ink, fontFamily: 'inherit' },
  });

export function DatePick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  if (Platform.OS === 'web') return webInput('date', value, onChange);
  return (
    <DateTimePicker
      value={fromISO(value)}
      mode="date"
      display={Platform.OS === 'ios' ? 'compact' : 'default'}
      locale="ru-RU"
      onChange={(_, d) => d && onChange(toISO(d))}
      style={{ alignSelf: 'flex-start' }}
    />
  );
}

/** Native compact time picker; value is "HH:MM". */
export function TimePick({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  if (Platform.OS === 'web') return webInput('time', value, onChange);
  return (
    <DateTimePicker
      value={at('2026-01-01', value)}
      mode="time"
      display={Platform.OS === 'ios' ? 'compact' : 'default'}
      locale="ru-RU"
      minuteInterval={5}
      onChange={(_, d) => d && onChange(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)}
    />
  );
}

export const Row = ({ children, style }: { children: React.ReactNode; style?: ViewStyle }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center' }, style]}>{children}</View>
);

export const Empty = ({ text }: { text: string }) => (
  <View style={{ padding: 24, alignItems: 'center' }}>
    <Text style={[T.small, { textAlign: 'center', lineHeight: 20 }]}>{text}</Text>
  </View>
);
