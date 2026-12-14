import { G, Path, Rect } from 'react-native-svg';
import { scaleKg, weight } from '@/physics/dynamics';
import { fixed } from '@/physics/format';
import type { ScalesFig } from '@/content/types';
import { useMomentumTime } from './MomentumDrawing';
import { Bo } from './story/bo';
import { Readout } from './forces/LiftRig';
import { Note, Vector, Rail, useRig, type Clip } from './forces/Studio';

export const SCALES_VB = { w: 340, h: 260 };

function Spring({ x, top }: { x: number; top: number }) {
  const { m, brass, gold, light } = useRig();
  const coil = (209 - top) / 6;
  return (
    <G transform={`translate(${x} ${top})`}>
      <Rect x={-5} width={10} height={211 - top} fill={m.metalSide} />
      {Array.from({ length: 6 }, (_, i) => (
        <G key={i} transform={`translate(0 ${i * coil})`} fill="none" strokeLinecap="round">
          <Path d={`M-15 0 L15 ${coil / 2}`} stroke={brass} strokeWidth={6} />
          <Path d={`M15 ${coil / 2} L-15 ${coil}`} stroke={gold} strokeWidth={5} />
          <Path d={`M13 ${coil / 2 - 1} L-14 ${coil - 1}`} stroke={light} strokeWidth={1.2} />
        </G>
      ))}
    </G>
  );
}

export function ScalesFigure({ fig, playing, still, setEnded }: Clip & { fig: ScalesFig }) {
  const { p, enamel, shade, rim, violet } = useRig();
  const t = useMomentumTime(playing, 1.65, `spring:${fig.m}`, setEnded);
  const fraction = still ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * t / 1.65);
  const n = weight(fig.m) * fraction;
  const top = 120 + 28 * fraction;
  return (
    <G>
      <Rail x={15} y={238} w={310} />
      <Rect x={28} y={159} width={214} height={78} rx={10} fill={shade} />
      <Rect x={28} y={154} width={211} height={79} rx={10} fill={enamel} />
      <Rect x={40} y={154} width={187} height={58} rx={4} fill={violet.soft} />
      <Spring x={73} top={top + 9} />
      <Spring x={194} top={top + 9} />
      <Path d="M25 120 H239" stroke={p.muted} strokeWidth={1.7} strokeDasharray="5 6" />
      <Rect x={25} y={top} width={216} height={10} rx={5} fill={shade} />
      <Rect x={25} y={top} width={216} height={5} rx={2.5} fill={rim} />
      <Bo x={134} y={top} k={0.78} />
      <Readout x={134} y={222} kg={scaleKg(n)} />
      <Path d={`M243 ${top} H289`} stroke={p.muted} strokeWidth={1.6} strokeDasharray="3 4" />
      <Vector x1={289} y1={top} x2={289} y2={top - 78 * fraction} color={p.force} />
      <Note primary x={332} y={Math.max(28, top - 78 * fraction - 11)} anchor="end" ink={p.forceText}>{`${fixed(n, 1)} N`}</Note>
      <Note x={134} y={191} size={18}>Spring</Note>
    </G>
  );
}
