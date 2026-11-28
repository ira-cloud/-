import { Platform } from 'react-native';
import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import type { GoalPath, PathStatus } from '../engine/progress';
import { daysBetween, fromISO } from '../engine/dates';
import { C, T } from './kit';

/** SVG text falls back to a serif font in browsers; match the app's system font. */
const FONT = Platform.OS === 'web' ? '-apple-system, system-ui, Helvetica, sans-serif' : undefined;

export const STATUS_COLOR: Record<PathStatus, string> = {
  done: '#3c8f4c',
  ok: '#3c8f4c',
  behind: '#C98A12',
  late: '#C0563F',
  none: '#8A8178',
};

const short = (iso: string) => {
  const d = fromISO(iso);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export function StatusPill({ status, label }: { status: PathStatus; label: string }) {
  const c = STATUS_COLOR[status];
  return (
    <View style={{ alignSelf: 'flex-start', backgroundColor: c + '22', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Text style={{ color: c, fontWeight: '700', fontSize: 13 }}>{label}</Text>
    </View>
  );
}

/** Point A → point B with "Вы здесь", like the pult's global goal track. Step marks sit along the line. */
export function GoalTrack({ path, accent }: { path: GoalPath; accent: string }) {
  const W = 340;
  const H = 74;
  const ml = 14;
  const mr = 14;
  const y = 40;
  const X = (p: number) => ml + ((W - ml - mr) * p) / 100;
  const nowX = X(path.pct);
  return (
    <View>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} accessibilityLabel={`Путь от ${path.aLabel} до ${path.bLabel}, сейчас ${path.nowLabel}`}>
        <Line x1={X(0)} x2={X(100)} y1={y} y2={y} stroke={C.line} strokeWidth={6} strokeLinecap="round" />
        <Line x1={X(0)} x2={nowX} y1={y} y2={y} stroke={accent} strokeWidth={6} strokeLinecap="round" />
        {path.marks.map((m, i) => (
          <Circle key={i} cx={X(m.pos)} cy={y} r={3.5} fill={m.done ? accent : C.card} stroke={m.done ? accent : C.faint} strokeWidth={1.5} />
        ))}
        {path.plan !== null ? <Line x1={X(path.plan)} x2={X(path.plan)} y1={y - 9} y2={y + 9} stroke={C.ink} strokeWidth={2} /> : null}
        <Circle cx={X(0)} cy={y} r={6} fill={C.card} stroke={C.ink} strokeWidth={2} />
        <Circle cx={X(100)} cy={y} r={6} fill={C.card} stroke={C.ink} strokeWidth={2} />
        <Circle cx={nowX} cy={y} r={8} fill={accent} stroke="#fff" strokeWidth={2.5} />
        <SvgText
          fontFamily={FONT}
          x={nowX < W / 2 ? Math.max(nowX - 8, 2) : Math.min(nowX + 8, W - 2)}
          y={y - 16}
          textAnchor={nowX < W / 2 ? 'start' : 'end'}
          fill={C.ink}
          fontSize={12}
          fontWeight="800"
        >
          {`Вы здесь: ${path.nowLabel}`}
        </SvgText>
        <SvgText fontFamily={FONT} x={X(0)} y={y + 24} textAnchor="start" fill={C.muted} fontSize={11}>
          {`А · ${path.aLabel}`}
        </SvgText>
        <SvgText fontFamily={FONT} x={X(100)} y={y + 24} textAnchor="end" fill={C.muted} fontSize={11}>
          {`Б · ${path.bLabel}`}
        </SvgText>
      </Svg>
    </View>
  );
}

/** Plan vs fact over time ("burn-up"), like the pult's big-goal chart: dashed plan, fact line, today dot, point Б, forecast. */
export function BurnUp({ path, accent, today }: { path: GoalPath; accent: string; today: string }) {
  if (!path.end) return <Text style={T.small}>Поставь срок цели, чтобы увидеть план и прогноз на графике.</Text>;
  const W = 340;
  const H = 200;
  const ml = 34;
  const mr = 52;
  const mt = 22;
  const mb = 26;
  const end = path.forecast && path.forecast > path.end ? path.forecast : path.end;
  const total = Math.max(1, daysBetween(path.start, end));
  const X = (d: string) => ml + ((W - ml - mr) * Math.max(0, daysBetween(path.start, d))) / total;
  const Y = (v: number) => mt + (H - mt - mb) * (1 - v / 100);
  const col = STATUS_COLOR[path.status];
  const planAt = (d: string) => Math.min(100, (100 * daysBetween(path.start, d)) / Math.max(1, daysBetween(path.start, path.end!)));
  const factPts = path.fact.map((f) => `${X(f.date)},${Y(f.pct)}`).join(' ');
  const lagArea =
    path.plan !== null && path.plan - path.pct > 5
      ? [...path.fact.map((f) => `${X(f.date)},${Y(planAt(f.date))}`), ...path.fact.slice().reverse().map((f) => `${X(f.date)},${Y(f.pct)}`)].join(' ')
      : null;
  const last = path.fact[path.fact.length - 1];
  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} accessibilityLabel={`План и факт: сделано ${path.pct}%, по плану ${path.plan ?? 0}%`}>
      {[0, 50, 100].map((v) => (
        <React.Fragment key={v}>
          <Line x1={ml} x2={W - mr} y1={Y(v)} y2={Y(v)} stroke={C.line} strokeWidth={1} />
          <SvgText fontFamily={FONT} x={ml - 6} y={Y(v) + 4} textAnchor="end" fill={C.muted} fontSize={10}>{`${v}%`}</SvgText>
        </React.Fragment>
      ))}
      {lagArea ? <Polygon points={lagArea} fill={col} fillOpacity={0.14} /> : null}
      <Line x1={X(path.start)} y1={Y(0)} x2={X(path.end)} y2={Y(100)} stroke={C.faint} strokeWidth={2} strokeDasharray="6 5" />
      {path.forecast && path.pct < 100 ? (
        <Line x1={X(last.date)} y1={Y(last.pct)} x2={X(path.forecast)} y2={Y(100)} stroke={col} strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" />
      ) : null}
      <Line x1={X(today)} x2={X(today)} y1={mt - 6} y2={H - mb} stroke={C.muted} strokeWidth={1} strokeDasharray="2 3" />
      <SvgText fontFamily={FONT} x={X(today)} y={mt - 10} textAnchor="middle" fill={C.muted} fontSize={10}>сегодня</SvgText>
      <Polyline points={factPts} fill="none" stroke={accent} strokeWidth={2.5} strokeLinejoin="round" />
      <Circle cx={X(path.end)} cy={Y(100)} r={6} fill={C.card} stroke={C.ink} strokeWidth={2} />
      <SvgText fontFamily={FONT} x={X(path.end) + 9} y={Y(100) - 4} fill={C.ink} fontSize={11} fontWeight="700">Точка Б</SvgText>
      <SvgText fontFamily={FONT} x={X(path.end) + 9} y={Y(100) + 10} fill={C.muted} fontSize={10}>{short(path.end)}</SvgText>
      <Circle cx={X(last.date)} cy={Y(last.pct)} r={6} fill={accent} stroke="#fff" strokeWidth={2} />
      <SvgText fontFamily={FONT} x={X(last.date) + 9} y={Y(last.pct) + 14} fill={C.ink} fontSize={11} fontWeight="700">{`${path.pct}%`}</SvgText>
      <SvgText fontFamily={FONT} x={X(path.start)} y={H - 8} fill={C.muted} fontSize={10}>{short(path.start)}</SvgText>
    </Svg>
  );
}

/** One line under the charts: pace and finish, as in the pult. */
export function paceText(path: GoalPath): string {
  if (path.pct >= 100) return 'Цель достигнута 🎉';
  const head = `Сделано ${path.pct}%${path.plan !== null ? `, по плану на сегодня ${path.plan}%` : ''}.`;
  if (!path.forecast) return path.pct > 0 ? `${head} Прогноз финиша появится через неделю пути.` : `${head} Темп пока нулевой: отметь первый шаг или внеси значение.`;
  if (!path.end) return `${head} При текущем темпе финиш ${short(path.forecast)}.`;
  return path.forecast <= path.end
    ? `${head} При текущем темпе успеешь к ${short(path.forecast)}, раньше срока.`
    : `${head} При текущем темпе финиш ${short(path.forecast)} вместо ${short(path.end)}.`;
}
