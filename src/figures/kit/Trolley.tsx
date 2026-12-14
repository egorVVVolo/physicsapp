import { memo, useContext } from 'react';
import { Circle, G as Group, Line, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { MonoLabel, SheetScale } from '../draw';

export const TROLLEY = { w: 90, h: 34, wheel: 7, buf: 15 };

type Assembly = {
  floor: number; facing: 1 | -1; text: string; buffer: 'spring' | 'putty' | 'none';
  squashed?: number; tone?: 'A' | 'B';
};

/** One rigid translation per cart, rather than a new path and coordinates
 * for each wheel, label, axle and spring on every frame. */
export function Trolley({ rear, ...assembly }: Assembly & { rear: number }) {
  const x = assembly.facing === 1 ? rear : rear - TROLLEY.w;
  return x === 0 ? <Cart {...assembly} /> : <Group transform={`translate(${x},0)`}><Cart {...assembly} /></Group>;
}

const Cart = memo(function Cart({ floor, facing, text, buffer, squashed = 0, tone = 'A' }: Assembly) {
  const { palette: p, soft, stroke, material, dark } = useTheme();
  const { w, h, wheel, buf } = TROLLEY;
  const X = (dx: number) => facing === 1 ? dx : w - dx;
  const top = floor - wheel * 2 - h + 2;
  const midY = top + h / 2;
  const bl = Math.max(2, buf - squashed);
  const zig = buffer === 'spring' ? Array.from({ length: 6 }, (_, i) =>
    `L${X(w + ((i + 1) * (bl - 2)) / 7)},${midY + (i % 2 === 0 ? -5 : 5)}`).join(' ') : '';
  const edge = soft[tone].edge;
  const scale = useContext(SheetScale);
  // A 14 pt mass label can outgrow a cart narrower than 68 pt. Keep its unit
  // and numerical value; shorten only the padding and a trailing zero.
  const label = scale > 0 && scale < 0.78
    ? text.replace(/(\.\d)0 kg$/, '$1 kg').replaceAll(' ', '\u202f')
    : text;
  return (
    <Group>
      <Rect x={0} y={top} width={w} height={h} rx={7} fill={soft[tone].fill} stroke={edge} strokeWidth={2} />
      <Path d={`M2,${top + h - 6}h${w - 4}q0,6 -6,6H8q-6,0 -6,-6Z`} fill={edge} opacity={dark ? 0.4 : 0.6} />
      <Line x1={7} y1={top + 3} x2={w - 7} y2={top + 3} stroke={dark ? edge : p.page} strokeWidth={2} strokeLinecap="round" opacity={0.65} />
      {[17, w - 17].map(x => (
        <Group key={x}>
          <Circle cx={x} cy={floor - wheel} r={wheel - 1} fill={soft.metal.fill} stroke={p.draw} strokeWidth={2.5} />
          <Circle cx={x} cy={floor - wheel} r={2.4} fill={edge} />
        </Group>
      ))}
      <MonoLabel x={w / 2} y={midY + 3.5} text={label} color={p.ink} size={14} />
      {buffer === 'spring' && (
        <Group>
          <Path d={`M${X(w)},${midY} ${zig} L${X(w + bl - 1)},${midY}`} fill="none" stroke={p.draw} strokeWidth={stroke.thin} strokeLinejoin="round" />
          <Line x1={X(w + bl)} y1={midY - 9} x2={X(w + bl)} y2={midY + 9} stroke={p.draw} strokeWidth={stroke.force} strokeLinecap="round" />
        </Group>
      )}
      {buffer === 'putty' && (
        <Rect x={Math.min(X(w), X(w + bl))} y={midY - 9 - squashed * 0.35} width={bl} height={18 + squashed * 0.7}
          rx={bl / 2} fill={material.wood} stroke={p.draw} strokeWidth={stroke.thin} />
      )}
    </Group>
  );
});
