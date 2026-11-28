import { Platform } from 'react-native';
import React from 'react';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import type { WheelKey } from '../model/types';
import { BLOCKS, WHEEL, wheelAvg } from '../model/wheel';
import { C } from './kit';

/** SVG text falls back to a serif font in browsers; match the app's system font. */
const FONT = Platform.OS === 'web' ? '-apple-system, system-ui, Helvetica, sans-serif' : undefined;

const R0 = 44;
const W = 11;
const deg = Math.PI / 180;

/** Ring segment between radii r1..r2 and angles a1..a2 (radians). Same maths as the pult's arcPath. */
function arc(r1: number, r2: number, a1: number, a2: number) {
  const p = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`;
  return `M${p(r2, a1)}A${r2} ${r2} 0 0 1 ${p(r2, a2)}L${p(r1, a2)}A${r1} ${r1} 0 0 0 ${p(r1, a1)}Z`;
}

/** Balance wheel: 12 spheres × 10 rings. Tapping a ring sets that score. */
export function Wheel({ scores, onScore, size = 360 }: { scores: Record<WheelKey, number>; onScore?: (k: WheelKey, v: number) => void; size?: number }) {
  const avg = wheelAvg(scores).toFixed(1).replace('.', ',');
  return (
    <Svg width="100%" height={(size * 392) / 550} viewBox="-275 -196 550 392" accessibilityLabel={`Колесо баланса, средняя оценка ${avg} из 10`}>
      {WHEEL.map((s, j) => {
        const a1 = (-90 + 30 * j + 1) * deg;
        const a2 = (-90 + 30 * (j + 1) - 1) * deg;
        const b = BLOCKS[s.block];
        const sc = scores[s.key] ?? 0;
        const am = (-90 + 30 * j + 15) * deg;
        const lr = R0 + 10 * W + 20;
        const x = lr * Math.cos(am);
        const y = lr * Math.sin(am);
        const anchor = Math.abs(Math.cos(am)) < 0.3 ? 'middle' : Math.cos(am) > 0 ? 'start' : 'end';
        return (
          <G key={s.key}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
              <Path
                key={v}
                d={arc(R0 + (v - 1) * W + 0.6, R0 + v * W - 0.6, a1, a2)}
                fill={v <= sc ? b.color : b.soft}
                fillOpacity={v <= sc ? 0.55 + v * 0.045 : 1}
                onPress={onScore ? () => onScore(s.key, v) : undefined}
              />
            ))}
            <SvgText fontFamily={FONT} x={x} y={y + 4} textAnchor={anchor} fill={b.color} fontSize={13} fontWeight="700">
              {`${j + 1}. ${s.short} ${sc}`}
            </SvgText>
          </G>
        );
      })}
      <Circle r={R0 - 3} fill={C.card} />
      <SvgText fontFamily={FONT} y={2} textAnchor="middle" fill={C.ink} fontSize={24} fontWeight="800">
        {avg}
      </SvgText>
      <SvgText fontFamily={FONT} y={18} textAnchor="middle" fill={C.muted} fontSize={11}>
        из 10
      </SvgText>
    </Svg>
  );
}
