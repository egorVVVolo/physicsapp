import { memo } from 'react';
import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { fixed } from '@/physics/format';
import { Bo } from '../story/bo';
import type { Mood } from '../story/mood';
import { Note, useRig } from './Studio';

export function Readout({ x, y, kg, unit = 'kg', inset = 1 }: { x: number; y: number; kg?: number; unit?: 'kg' | 'N'; inset?: number }) {
  const { black, light } = useRig();
  return (
    <G transform={`translate(${x} ${y})`}>
      <Rect x={-54} y={-15} width={108} height={30} rx={5} fill={black} />
      <Note primary inset={inset} x={0} y={8} ink={light}>{kg === undefined ? '— — —' : `${fixed(kg, 1)} ${unit}`}</Note>
    </G>
  );
}

/** Rider is used instead of the panda cast in unfamiliar transfer situations. */
export function Rider({ x, y }: { x: number; y: number }) {
  const { m, black, aqua, sea, gold } = useRig();
  return (
    <G transform={`translate(${x} ${y})`}>
      <Path d="M-19 -58 H18 L13 -5 H3 L-1 -39 L-7 -5 H-16Z" fill={m.trousers} />
      <Path d="M-17 0 V-8 H-6 L1 -4 V0 M3 0 V-8 H14 L22 -4 V0" fill={black} />
      <Rect x={-6} y={-96} width={13} height={19} rx={5} fill={m.skinB} />
      <Path d="M-6 -90 Q0 -81 7 -90 L19 -86 L24 -56 H-23 L-19 -84Z" fill={aqua} />
      <Path d="M-17 -80 L-20 -53 L-26 -45 M17 -80 L23 -61 L26 -45" fill="none" stroke={m.skinB} strokeWidth={8} strokeLinecap="round" />
      <Path d="M-20 -86 Q-26 -81 -26 -67 H-13 L-12 -84 M17 -86 Q25 -85 26 -68 H14 L10 -84" fill={sea} />
      <Circle cy={-104} r={14} fill={m.skinB} />
      <Path d="M-13 -98 Q-22 -110 -13 -117 Q-8 -123 0 -119 Q19 -124 16 -106 Q3 -106 0 -112 Q-5 -104 -13 -104Z" fill={black} />
      <Circle cx={6} cy={-102} r={1.8} fill={black} />
      <Path d="M-12 -88 L-4 -80 H9 L13 -88" fill="none" stroke={gold} strokeWidth={4} />
    </G>
  );
}

export const Cabin = memo(function Cabin({ x, mood, kg, rider, broken, momo = false, inset = 1 }: {
  x: number; mood: Mood; kg?: number; rider?: boolean; broken?: boolean; momo?: boolean; inset?: number;
}) {
  const { p, enamel, shade, rim, violet, light, m, gold, black } = useRig();
  return (
    <G transform={`translate(${x} 0)`}>
      {broken
        ? <Path d="M-6 0 V7 L-10 12 M-3 16 L-6 21 V32 M5 0 L6 11 M8 18 L5 23 V33" stroke={p.muted} strokeWidth={3} fill="none" />
        : <Path d="M-6 0 V33 M6 0 V33" stroke={p.muted} strokeWidth={3} />}
      <Rect x={-22} y={22} width={44} height={16} rx={4} fill={p.label} />
      <Rect x={-72} y={31} width={144} height={205} rx={12} fill={shade} />
      <Rect x={-72} y={29} width={141} height={201} rx={11} fill={enamel} />
      <Rect x={-63} y={39} width={124} height={180} rx={5} fill={violet.soft} />
      <Path d="M-63 39 l12 14 v148 l-12 18Z M61 39 l-12 14 v148 l12 18Z" fill={rim} opacity={0.56} />
      <Path d="M-63 39 H61 l-12 14 H-51Z" fill={shade} opacity={0.42} />
      <Path d="M-51 201 H49 L61 219 H-63Z" fill={m.metalSide} />
      <Rect x={-27} y={41} width={54} height={6} rx={3} fill={light} />
      <Rect x={-60} y={127} width={119} height={5} rx={2} fill={m.metal} />
      <Path d="M-67 217 V41 Q-67 34 -60 34 H60" stroke={rim} strokeWidth={2} fill="none" />
      <Rect x={47} y={86} width={10} height={27} rx={4} fill={black} />
      <Circle cx={52} cy={94} r={2.5} fill={gold} />
      <Circle cx={52} cy={104} r={2.5} fill={m.metal} />
      <Ellipse cy={218} rx={62} ry={5} fill={black} opacity={0.23} />
      <Rect x={-56} y={185} width={112} height={34} rx={5} fill={m.metalSide} />
      <Rect x={-56} y={184} width={112} height={6} rx={3} fill={m.metal} />
      <Readout x={0} y={203} kg={kg} inset={inset} />
      {rider ? <Rider x={0} y={184} /> : <Bo x={0} y={184} mood={mood} k={momo ? 0.9 : 0.83} />}
    </G>
  );
});
