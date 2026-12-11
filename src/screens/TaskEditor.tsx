import { confirmAction } from '../ui/dialog';
import React, { useEffect, useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import type { Channel, HHMM, Priority, Repeat, Task, TaskKind } from '../model/types';
import { fillTemplate, MESSAGE_TEMPLATES } from '../model/templates';
import { sendPrepared } from '../services/send';
import { photosSupported } from '../services/photos';
import { PhotoStrip } from '../ui/Photos';
import { FolderPicker } from '../ui/FolderPicker';
import { ancestry } from '../engine/tree';
import { addDays, WEEKDAY_SHORT } from '../engine/dates';
import { repeatLabel } from '../engine/recurrence';
import { addTask, deleteTask, moveTask, updateTask } from '../store/actions';
import { useStore } from '../store/Store';
import { Button, C, Chip, Chips, DatePick, Field, Input, Row, Sheet, T, TimePick } from '../ui/kit';

export interface TaskDraft {
  task?: Task;
  /** 'note' opens the editor as «Новая запись». */
  kind?: TaskKind;
  sphereId?: string;
  goalId?: string | null;
  date?: string | null;
}

const REPEATS: { label: string; r: Repeat | null }[] = [
  { label: 'Не повторять', r: null },
  { label: 'Каждый день', r: { n: 1, u: 'd' } },
  { label: 'По будням', r: { n: 1, u: 'w', weekdays: [1, 2, 3, 4, 5] } },
  { label: 'Каждую неделю', r: { n: 1, u: 'w' } },
  { label: 'Каждые 2 недели', r: { n: 2, u: 'w' } },
  { label: 'Каждый месяц', r: { n: 1, u: 'm' } },
  { label: 'Каждый год', r: { n: 1, u: 'y' } },
];

const sameRepeat = (a: Repeat | null, b: Repeat | null) => JSON.stringify(a) === JSON.stringify(b);

/** "каждые 2 часа с 9 до 21" */
const everyHours = (n: number, from: number, to: number): HHMM[] => {
  const out: HHMM[] = [];
  for (let h = from; h <= to; h += n) out.push(`${String(h).padStart(2, '0')}:00`);
  return out;
};

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WARNS: { label: string; v: Task['warn'] }[] = [
  { label: 'Нет', v: null },
  { label: 'За 1 день', v: { n: 1, u: 'd' } },
  { label: 'За 3 дня', v: { n: 3, u: 'd' } },
  { label: 'За неделю', v: { n: 1, u: 'w' } },
  { label: 'За 2 недели', v: { n: 2, u: 'w' } },
  { label: 'За месяц', v: { n: 1, u: 'm' } },
];

export function TaskEditor({ draft, onClose }: { draft: TaskDraft | null; onClose: () => void }) {
  const { data, today, update } = useStore();
  const editing = draft?.task;
  const [title, setTitle] = useState('');
  const [sphereId, setSphereId] = useState('');
  const [goalId, setGoalId] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(today);
  const [times, setTimes] = useState<HHMM[]>([]);
  const [repeat, setRepeat] = useState<Repeat | null>(null);
  const [newTime, setNewTime] = useState<HHMM>('09:00');
  const [note, setNote] = useState('');
  const [priority, setPriority] = useState<Priority>('normal');
  const [kind, setKind] = useState<TaskKind>('task');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [channel, setChannel] = useState<Channel>('sms');
  const [who, setWho] = useState('');
  const [warn, setWarn] = useState<Task['warn']>(null);
  const [photos, setPhotos] = useState<string[]>([]);

  useEffect(() => {
    if (!draft) return;
    const t = draft.task;
    const goal = data.goals.find((g) => g.id === (t?.goalId ?? draft.goalId));
    setTitle(t?.title ?? '');
    setSphereId(t?.sphereId ?? goal?.sphereId ?? draft.sphereId ?? data.spheres[0]?.id ?? '');
    setGoalId(t ? t.goalId : draft.goalId ?? null);
    setDate(t ? t.date : draft.kind === 'note' ? null : draft.date === undefined ? today : draft.date);
    setTimes(t?.times ?? []);
    setRepeat(t?.repeat ?? null);
    setNote(t?.note ?? '');
    setPriority(t?.priority ?? 'normal');
    setKind(t?.kind ?? draft.kind ?? 'task');
    setPhone(t?.phone ?? '');
    setMessage(t?.message ?? '');
    setChannel(t?.channel ?? 'sms');
    setWho('');
    setWarn(t?.warn ?? null);
    setPhotos(t?.photos ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  // goals of this folder and of the folders above it
  const up = new Set(ancestry(data, sphereId).map((x) => x.id));
  const goals = data.goals.filter((g) => up.has(g.sphereId) && !g.doneAt);
  const canSave = title.trim().length > 0 && !!sphereId && (!repeat || !!date) && (kind !== 'message' || message.trim().length > 0);

  const save = () => {
    const fields = {
      title: title.trim(),
      sphereId,
      goalId,
      date: repeat && !date ? today : date,
      times: [...new Set(times)].sort(),
      repeat,
      note: note.trim(),
      priority,
      kind,
      phone: (kind === 'call' || kind === 'message') && phone.trim() ? phone.trim() : null,
      message: kind === 'message' ? message.trim() : '',
      channel,
      warn,
      photos,
    };
    update((d) => {
      const next = editing ? updateTask(d, editing.id, fields) : addTask(d, fields, today);
      // a checklist moved to another folder takes its points along
      return editing?.kind === 'list' && editing.sphereId !== sphereId
        ? { ...next, tasks: next.tasks.map((t) => (t.listId === editing.id ? { ...t, sphereId } : t)) }
        : next;
    });
    onClose();
  };

  const remove = () =>
    confirmAction(kind === 'list' ? 'Удалить список вместе с пунктами?' : kind === 'note' ? 'Удалить запись?' : 'Удалить дело?', editing?.title ?? '', 'Удалить', () => {
      update((d) => deleteTask(d, editing!.id));
      onClose();
    });

  const toggleWeekday = (wd: number) => {
    const base = repeat ?? { n: 1, u: 'w' as const };
    const cur = new Set(base.weekdays ?? []);
    cur.has(wd) ? cur.delete(wd) : cur.add(wd);
    setRepeat({ n: base.u === 'w' ? base.n : 1, u: 'w', weekdays: [...cur].sort() });
  };

  return (
    <Sheet visible={!!draft} title={kind === 'list' ? 'Список' : editing?.listId ? 'Пункт списка' : kind === 'note' ? (editing ? 'Запись' : 'Новая запись') : editing ? 'Дело' : 'Новое дело'} onClose={onClose} onSave={save} canSave={canSave}>
      <Field label="Что сделать">
        <Input value={title} onChangeText={setTitle} placeholder={kind === 'message' ? 'Кому и зачем: поздравить маму' : 'Например: снять 3 рилса'} autoFocus={!editing} returnKeyType="done" />
      </Field>

      <Field label="Подробности">
        <Input value={note} onChangeText={setNote} placeholder="Дозировка, что купить, ссылка…" multiline />
      </Field>

      {photosSupported || photos.length ? (
        <Field label="Фото">
          <PhotoStrip ids={photos} onChange={setPhotos} />
        </Field>
      ) : null}

      <Field label="Важность">
        <Chips>
          <Chip label="🔥 Важное" active={priority === 'high'} color="#C0563F" onPress={() => setPriority('high')} />
          <Chip label="Обычное" active={priority === 'normal'} onPress={() => setPriority('normal')} />
          <Chip label="Второстепенное" active={priority === 'low'} color="#8A8178" onPress={() => setPriority('low')} />
        </Chips>
      </Field>

      {kind !== 'list' ? (
      <Field label="Тип">
        <Chips>
          <Chip label="Дело" active={kind === 'task'} onPress={() => setKind('task')} />
          <Chip label="⏰ Будильник" active={kind === 'alarm'} onPress={() => { setKind('alarm'); if (!date) setDate(today); }} />
          <Chip label="📞 Звонок" active={kind === 'call'} onPress={() => setKind('call')} />
          <Chip label="✉️ Сообщение" active={kind === 'message'} onPress={() => { setKind('message'); if (!date) setDate(today); }} />
          <Chip
            label="📝 Запись"
            active={kind === 'note'}
            onPress={() => {
              setKind('note');
              setRepeat(null);
              setTimes([]);
              setGoalId(null);
              if (!editing) setDate(null);
            }}
          />
        </Chips>
        {kind === 'note' ? (
          <Text style={T.small}>
            Не дело, а то, что надо хранить: документ, бронь, договор, идея. Без галочки. Можно приложить фото и поставить дату, например срок действия паспорта, и тревогу заранее.
          </Text>
        ) : null}
        {kind === 'alarm' ? (
          <Text style={T.small}>Звенит в указанное время даже в режиме «Фокус» и повторяет через 5 и 10 минут, пока не отметишь.</Text>
        ) : null}
        {kind === 'call' ? (
          <Input value={phone} onChangeText={setPhone} placeholder="Номер телефона" keyboardType="phone-pad" style={{ marginTop: 4 }} />
        ) : null}
      </Field>
      ) : null}

      {kind === 'message' ? (
        <Field label="Сообщение">
          <Chips>
            <Chip label="SMS" active={channel === 'sms'} onPress={() => setChannel('sms')} />
            <Chip label="WhatsApp" active={channel === 'whatsapp'} onPress={() => setChannel('whatsapp')} />
            <Chip label="Другое приложение" active={channel === 'share'} onPress={() => setChannel('share')} />
          </Chips>
          {channel !== 'share' ? (
            <Input value={phone} onChangeText={setPhone} placeholder="Номер получателя" keyboardType="phone-pad" style={{ marginBottom: 8 }} />
          ) : (
            <Text style={[T.small, { marginBottom: 8 }]}>Откроется меню «Поделиться»: Telegram, Инстаграм, почта — выберешь, куда.</Text>
          )}
          <Text style={[T.small, { marginBottom: 6 }]}>Готовые тексты:</Text>
          <Input value={who} onChangeText={setWho} placeholder="Имя для обращения, например: Мамочка" style={{ marginBottom: 8 }} />
          <Chips>
            {MESSAGE_TEMPLATES.map((m) => (
              <Chip key={m.label} label={m.label} onPress={() => setMessage(fillTemplate(m.text, who))} />
            ))}
          </Chips>
          <Input value={message} onChangeText={setMessage} placeholder="Текст сообщения" multiline />
          <Text style={[T.small, { marginTop: 6 }]}>
            В указанное время придёт напоминание. Нажмёшь — откроется {channel === 'sms' ? 'SMS' : channel === 'whatsapp' ? 'WhatsApp' : 'меню «Поделиться»'} с этим текстом, останется нажать «Отправить».
          </Text>
          {message.trim() ? (
            <Pressable onPress={() => sendPrepared({ phone: phone.trim() || null, message, channel })} style={{ paddingVertical: 8 }}>
              <Text style={{ color: C.accent, fontWeight: '700' }}>Отправить сейчас</Text>
            </Pressable>
          ) : null}
        </Field>
      ) : null}

      <Field label="Папка">
        <FolderPicker
          value={sphereId}
          onChange={(id) => {
            setSphereId(id);
            if (goalId && !ancestry(data, id).some((x) => x.id === data.goals.find((g) => g.id === goalId)?.sphereId)) setGoalId(null);
          }}
        />
      </Field>

      {goals.length && kind !== 'note' && kind !== 'list' && !editing?.listId ? (
        <Field label="Цель (шаг к ней)">
          <Chips>
            <Chip label="Без цели" active={!goalId} onPress={() => setGoalId(null)} />
            {goals.map((g) => (
              <Chip key={g.id} label={g.title} active={g.id === goalId} onPress={() => setGoalId(g.id)} />
            ))}
          </Chips>
        </Field>
      ) : null}

      <Field label={kind === 'note' ? 'Дата (необязательно)' : 'Когда'}>
        {kind === 'note' ? (
          <Chips>
            <Chip label="Без даты" active={!date} onPress={() => setDate(null)} />
            <Chip label="Указать дату" active={!!date} onPress={() => setDate(date ?? today)} />
          </Chips>
        ) : (
          <Chips>
            <Chip label="Сегодня" active={date === today} onPress={() => setDate(today)} />
            <Chip label="Завтра" active={date === addDays(today, 1)} onPress={() => setDate(addDays(today, 1))} />
            <Chip label="Когда-нибудь" active={!date} onPress={() => { setDate(null); setRepeat(null); setTimes([]); }} />
          </Chips>
        )}
        {date ? (
          <Row>
            <Text style={[T.small, { marginRight: 8 }]}>{repeat ? 'Начиная с' : 'Дата'}</Text>
            <DatePick value={date} onChange={setDate} />
          </Row>
        ) : null}
      </Field>

      {date ? (
        <>
          {kind !== 'note' ? (
          <Field label="Повтор">
            <Chips>
              {REPEATS.map((x) => (
                <Chip key={x.label} label={x.label} active={sameRepeat(x.r, repeat)} onPress={() => setRepeat(x.r)} />
              ))}
            </Chips>
            <Text style={[T.small, { marginVertical: 6 }]}>Или по дням недели:</Text>
            <Chips>
              {[1, 2, 3, 4, 5, 6, 0].map((wd) => (
                <Chip key={wd} label={WEEKDAY_SHORT[wd]} active={!!repeat?.weekdays?.includes(wd)} onPress={() => toggleWeekday(wd)} />
              ))}
            </Chips>
            {repeat ? (
              <>
                <Text style={[T.small, { marginVertical: 6 }]}>Только в эти месяцы (пусто — круглый год):</Text>
                <Chips>
                  {MONTHS.map((m, i) => (
                    <Chip
                      key={m}
                      label={m}
                      active={!!repeat.season?.includes(i)}
                      onPress={() => {
                        const cur = new Set(repeat.season ?? []);
                        cur.has(i) ? cur.delete(i) : cur.add(i);
                        setRepeat({ ...repeat, season: cur.size ? [...cur].sort((a, b) => a - b) : undefined });
                      }}
                    />
                  ))}
                </Chips>
                <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                  <Text style={[T.body, { flex: 1 }]}>На выходных</Text>
                  <Switch value={!!repeat.weekend} onValueChange={(v) => setRepeat({ ...repeat, weekend: v || undefined })} />
                </Row>
                <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
                  <View style={{ flex: 1, paddingRight: 8 }}>
                    <Text style={T.body}>Считать от последнего раза</Text>
                    <Text style={T.small}>Для педикюра, стрижки, анализов: следующий раз считается от дня, когда сделала.</Text>
                  </View>
                  <Switch value={!!repeat.fromDone} onValueChange={(v) => setRepeat({ ...repeat, fromDone: v || undefined })} />
                </Row>
                <Text style={[T.small, { color: C.ink }]}>Повторяется {repeatLabel(repeat)}</Text>
              </>
            ) : null}
          </Field>
          ) : null}

          <Field label="⚠️ Тревога заранее">
            <Chips>
              {WARNS.map((w) => (
                <Chip key={w.label} label={w.label} active={JSON.stringify(w.v) === JSON.stringify(warn)} onPress={() => setWarn(w.v)} />
              ))}
            </Chips>
            <Text style={T.small}>
              {kind === 'note' ? 'Например, продлить паспорт за месяц до даты.' : 'Например, записаться к врачу или косметологу за 2 недели.'}
            </Text>
          </Field>

          {kind !== 'note' ? (
          <Field label="Напомнить">
            <Chips>
              {times.map((t) => (
                <Chip key={t} label={`${t}  ✕`} active onPress={() => setTimes(times.filter((x) => x !== t))} />
              ))}
            </Chips>
            <Row style={{ flexWrap: 'wrap' }}>
              <TimePick value={newTime} onChange={setNewTime} />
              <Pressable onPress={() => setTimes([...new Set([...times, newTime])].sort())} style={{ marginLeft: 12, paddingVertical: 8 }}>
                <Text style={{ color: C.accent, fontWeight: '700' }}>+ добавить время</Text>
              </Pressable>
            </Row>
            <Pressable onPress={() => setTimes(everyHours(2, 9, 21))} style={{ paddingVertical: 8 }}>
              <Text style={{ color: C.accent }}>Каждые 2 часа с 9 до 21 (например, вода)</Text>
            </Pressable>
            {!times.length ? (
              <Text style={[T.small, kind !== 'task' && { color: C.warn }]}>
                {kind === 'alarm'
                  ? 'Добавь время, иначе будильник не зазвонит.'
                  : kind === 'message'
                    ? 'Добавь время, когда отправить сообщение.'
                    : 'Без времени дело попадёт в утреннюю сводку и вечернюю проверку.'}
              </Text>
            ) : null}
          </Field>
          ) : null}
        </>
      ) : null}

      {editing ? (
        <View style={{ marginTop: 12 }}>
          {!editing.repeat && editing.kind !== 'note' ? (
            <Row style={{ justifyContent: 'space-between', marginBottom: 16 }}>
              <Text style={T.body}>Сделано</Text>
              <Switch
                value={editing.done}
                onValueChange={(v) => {
                  update((d) => updateTask(d, editing.id, { done: v, doneLog: v ? [...editing.doneLog, today].sort() : editing.doneLog.slice(0, -1) }));
                  onClose();
                }}
              />
            </Row>
          ) : null}
          {!editing.repeat && !editing.done && editing.date && editing.kind !== 'note' ? (
            <Button
              title="↪ Перенести на завтра"
              kind="ghost"
              style={{ marginBottom: 12 }}
              onPress={() => {
                update((d) => moveTask(d, editing.id, addDays(today, 1)));
                onClose();
              }}
            />
          ) : null}
          <Button title={kind === 'list' ? 'Удалить список' : editing.listId ? 'Удалить пункт' : kind === 'note' ? 'Удалить запись' : 'Удалить дело'} kind="danger" onPress={remove} />
        </View>
      ) : null}
    </Sheet>
  );
}
