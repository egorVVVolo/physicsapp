/** A small rig of interchangeable parts. Violet enamel is apparatus; blue is
 * reserved for applied forces. All parts use a top-left key light. */
import { memo, useContext, type ReactNode } from 'react';
import { Circle, Ellipse, G, Line, Path, Polygon, Rect, Text } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelPalette } from '@/theme/tokens';
import type { DrawClock } from '../anim';
import { SheetScale } from '../draw';
import { primaryLabelSize, vectorInk } from './legibility';

export type Clip = { playing: boolean; still: boolean; setEnded: (ended: boolean) => void; clock?: DrawClock };

export function useRig() {
  const { palette: p, material: m, level, dark } = useTheme();
  return {
    p, m, violet: level(levelPalette.forces),
    gold: dark ? '#F5BB69' : '#E99A35', brass: dark ? '#C18845' : '#925014',
    enamel: dark ? '#A79AF4' : '#7661DB', shade: dark ? '#554694' : '#483893',
    rim: dark ? '#D8D0FF' : '#C7BEFF', light: '#FFF9E8', black: '#212338',
    aqua: dark ? '#79C8B9' : '#40AB9E', sea: dark ? '#2E6D69' : '#21776D',
  };
}

type NoteProps = {
  x: number; y: number; children: ReactNode; size?: number;
  anchor?: 'start' | 'middle' | 'end'; ink?: string;
  primary?: true; inset?: number;
};
export function Note({ x, y, children, size, anchor = 'middle', ink, primary, inset = 1 }: NoteProps) {
  const { palette: p } = useTheme();
  const scale = useContext(SheetScale);
  const fontSize = primary ? primaryLabelSize(scale, inset, size) : size ?? 16;
  return <Text x={x} y={y} textAnchor={anchor} fontFamily={primary ? font.bodyBold : font.bodySemi} fontSize={fontSize} fill={ink ?? p.ink}>{children}</Text>;
}

export function Vector({ x1, y1, x2, y2, color, width, dashed }: { x1: number; y1: number; x2: number; y2: number; color: string; width?: number; dashed?: boolean }) {
  const v = vectorInk(x1, y1, x2, y2, width);
  if (!v) return null;
  return <G>
    <Line x1={x1} y1={y1} x2={v.base[0]} y2={v.base[1]} stroke={color} strokeWidth={v.shaft}
      strokeLinecap="butt" strokeDasharray={dashed ? '6 4' : undefined} />
    <Polygon points={[v.tip, v.left, v.right].map(q => q.join(',')).join(' ')}
      fill={dashed ? 'none' : color} stroke={color} strokeWidth={dashed ? Math.min(2,v.shaft) : 0} strokeLinejoin="round" />
  </G>;
}

/** Two strands turn together around the same path, even when it goes slack. */
export function Cord({ d, width = 4 }: { d: string; width?: number }) {
  const { brass, gold, light } = useRig();
  return (
    <G fill="none" strokeLinecap="round" strokeLinejoin="round">
      <Path d={d} stroke={brass} strokeWidth={width + 1.4} />
      <Path d={d} stroke={gold} strokeWidth={width} />
      <Path d={d} stroke={light} strokeWidth={0.75 * width} strokeDasharray={`1 ${width + 2}`} opacity={0.6} />
    </G>
  );
}

export const Rail = memo(function Rail({ x, y, w, offset = 0 }: { x: number; y: number; w: number; offset?: number }) {
  const { p, m } = useRig();
  const ticks = Array.from({ length: Math.floor(w / 18) + 1 }, (_, i) => 18 * i - offset % 18)
    .filter(u => u > 2 && u < w - 3).map(u => `M${u} 5 v6`).join('');
  return (
    <G transform={`translate(${x} ${y})`}>
      <Rect width={w} height={13} rx={3} fill={m.metalSide} />
      <Rect width={w} height={9} rx={2} fill={p.drawFill} />
      <Path d={`M1 1 h${w - 2}`} stroke={p.draw} strokeWidth={2} />
      <Path d={ticks} stroke={m.metalSide} strokeWidth={2.2} />
    </G>
  );
});

export const Wheel = memo(function Wheel({ x, y, r = 10, roll = 0 }: { x: number; y: number; r?: number; roll?: number }) {
  const { p, m, black, light } = useRig();
  return (
    <G transform={`translate(${x} ${y}) scale(${r / 10})`}>
      <Circle r={10} fill={black} stroke={p.draw} strokeWidth={1} />
      <Circle r={7} fill={m.metal} />
      <Path d="M-5 0 Q-5 -5 0 -5" fill="none" stroke={light} strokeWidth={2} />
      <Path d="M0 -7 V7 M-7 0 H7" stroke={m.metalSide} strokeWidth={2.5} rotation={roll} />
      <Circle r={3} fill={black} />
    </G>
  );
});

/** Front face centred at x,y. Sole sits at y + 32, hitch at x + 44. */
export const Cargo = memo(function Cargo({ x, y, scale = 1, children }: { x: number; y: number; scale?: number; children?: ReactNode }) {
  const { p, black, light, enamel, shade, rim, gold, brass } = useRig();
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Ellipse cx={3} cy={32} rx={52} ry={5} fill={p.ink} opacity={0.12} />
      <Path d="M-45 -24 L-34 -33 H39 L46 -27 V22 L38 32 H-40 Q-45 32 -45 27Z" fill={shade} />
      <Path d="M-45 -24 L-34 -33 H39 L46 -27 L37 -22Z" fill={rim} />
      <Rect x={-45} y={-25} width={82} height={54} rx={4} fill={enamel} />
      <Path d="M-40 -23 H33 M-43 -17 V22" fill="none" stroke={light} opacity={0.53} strokeWidth={1.6} />
      <Path d="M-44 -11 H36 L45 -17 M-44 20 H36 L45 14" stroke={shade} strokeWidth={2.5} fill="none" />
      {[-34, 20].map(u => (
        <G key={u}>
          <Path d={`M${u} -25 l10 -8 h8 l-10 8`} fill={light} />
          <Rect x={u} y={-25} width={8} height={55} rx={1} fill={gold} />
          <Rect x={u} y={-3} width={8} height={9} rx={1} fill={brass} />
          <Path d={`M${u} 0 h8`} stroke={light} />
        </G>
      ))}
      <Rect x={-16} y={-19} width={24} height={5} rx={2.5} fill={shade} />
      {children ?? (
        <G stroke={light} strokeWidth={2.8} fill="none" strokeLinejoin="round">
          <Path d="M-15 13 H7 M-9 10 V-3 M-14 2 L-9 -3 L-4 2 M2 10 V-3 M-3 2 L2 -3 L7 2" />
        </G>
      )}
      <Circle cx={43} cy={0} r={4.5} fill={black} stroke={rim} strokeWidth={2} />
    </G>
  );
});

export const Trolley = memo(function Trolley({ x, y, w = 76, roll = 0, second, children }: {
  x: number; y: number; w?: number; roll?: number; second?: boolean; children?: ReactNode;
}) {
  const { p, enamel, shade, aqua, sea, light, black } = useRig();
  const front = second ? aqua : enamel;
  const edge = second ? sea : shade;
  return (
    <G transform={`translate(${x} ${y})`}>
      <Ellipse cx={1} rx={w / 2} ry={3} fill={p.ink} opacity={0.12} />
      <Rect x={-w / 2} y={-45} width={w} height={34} rx={7} fill={edge} />
      <Rect x={-w / 2} y={-45} width={w} height={29} rx={7} fill={front} />
      <Path d={`M${4 - w / 2} -40 q1 -3 5 -3 h${w - 18}`} stroke={light} strokeWidth={2} opacity={0.65} fill="none" />
      <Rect x={-w / 2} y={-18} width={w} height={6} rx={3} fill={black} />
      {children}
      {[-1, 1].map(side => <Wheel key={side} x={side * (w / 2 - 14)} y={-9} r={9} roll={roll} />)}
    </G>
  );
});
