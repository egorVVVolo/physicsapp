import { G, Path } from 'react-native-svg';
import { normalInLift, scaleKg } from '@/physics/dynamics';
import { fixed } from '@/physics/format';
import type { LiftPairFig } from '@/content/types';
import { ForceArrow } from './draw';
import { moodOf } from './story/mood';
import { Cabin } from './forces/LiftRig';
import { Note, useRig } from './forces/Studio';

export const LIFT_PAIR_VB = { w: 340, h: 230 };

export function LiftPairFigure({ fig }: { fig: LiftPairFig; playing: boolean }) {
  const { p } = useRig();
  return (
    <G>
      {[0, fig.a].map((a, i) => {
        const n = normalInLift(fig.m, a);
        const x = 70 + 169 * i;
        const top = 159 - n * 0.152;
        return (
          <G key={i}>
            <G transform={`translate(${x} 0) scale(0.85)`}>
              <Cabin x={0} mood={moodOf(a)} kg={scaleKg(n)} />
            </G>
            <Path d={`M${x + 62} 159 h26`} stroke={p.muted} strokeWidth={2} />
            <ForceArrow x1={x + 76} y1={159} x2={x + 76} y2={top} color={p.force} />
            <Note x={x + 76} y={top - 8} ink={p.forceText}>N</Note>
            <Note x={x + 5} y={223}>{a === 0 ? 'At rest' : `a = +${fixed(a, 1)} m/s²`}</Note>
          </G>
        );
      })}
    </G>
  );
}
