import { Circle, G, Path, Rect } from 'react-native-svg';
import { fallVtCurve } from '@/physics/drag';
import type { FallVtFig } from '@/content/types';
import { STILL, type DrawClock } from './anim';
import { DrawnFade } from './draw';
import { Note, useRig } from './forces/Studio';

export const FALL_VT_VB = { w: 340, h: 234 };
export const fallVtPoints = (fig: FallVtFig) => fallVtCurve(fig.curve, fig.vt, fig.chute, fig.tEnd, 0.25);

type TraceProps = {
  points: { t: number; v: number }[]; vMax: number; tEnd: number;
  change?: { open: number; inflate: number }; side?: boolean;
};

/** A shared axis and time band for the actual fall and each proposed trace.
 * A shaded interval marks a change of posture, never the 'right' graph. */
export function VelocityTrace({ points, vMax, tEnd, change, side }: TraceProps) {
  const { p, violet } = useRig();
  const x = side ? 164 : 43, w = side ? 154 : 272;
  const bottom = 181, top = 33;
  const X = (t: number) => x + w * t / tEnd;
  const Y = (v: number) => bottom - (bottom - top) * v / vMax;
  const d = points.map(({ t, v }, i) => `${i ? 'L' : 'M'}${X(t).toFixed(2)} ${Y(v).toFixed(2)}`).join('');
  const endpoint = points[points.length - 1];
  // Three numbered anchors plus stronger curve; minor lines need no labels.
  const yStep = 20;
  const xStep = side ? 15 : 10;
  return (
    <G>
      {change && (
        <G>
          <Rect x={X(change.open)} y={top} width={w * change.inflate / tEnd} height={bottom - top} fill={violet.main} opacity={0.12} />
          <Path d={`M${X(change.open)} ${top} V${bottom}`} stroke={p.muted} strokeWidth={1.6} strokeDasharray="4 4" />
        </G>
      )}
      {Array.from({ length: Math.floor(vMax / yStep) }, (_, i) => (i + 1) * yStep).map(v => (
        <G key={v}>
          <Path d={`M${x - 3} ${Y(v)} H${x + w}`} stroke={p.paperLine} strokeWidth={1.2} />
          <Note x={x - 8} y={Y(v) + 6} ink={p.label} size={18} anchor="end">{String(v)}</Note>
        </G>
      ))}
      <Path d={`M${x} ${top - 4} V${bottom} h${w + 5}`} fill="none" stroke={p.draw} strokeWidth={2} />
      {Array.from({ length: Math.floor(tEnd / xStep) + 1 }, (_, i) => i * xStep).map(t => (
        <G key={t}>
          <Path d={`M${X(t)} ${bottom} v5`} stroke={p.draw} strokeWidth={1.6} />
          <Note x={X(t)} y={206} size={18} ink={p.label}>{String(t)}</Note>
        </G>
      ))}
      <Note x={x} y={21} size={20} anchor="start">v (m/s)</Note>
      <Note x={x + w * (side ? 0.74 : 0.83)} y={220} size={18}>t (s)</Note>
      {points.length > 1 && <Path d={d} fill="none" stroke={violet.text} strokeWidth={4.6} strokeLinejoin="round" strokeLinecap="round" />}
      {endpoint && <Circle cx={X(endpoint.t)} cy={Y(endpoint.v)} r={6.5} fill={violet.text} stroke={p.paper} strokeWidth={1.8} />}
    </G>
  );
}

export function FallVtFigure({ fig, clock = STILL }: { fig: FallVtFig; clock?: DrawClock }) {
  const max = Math.ceil(Math.max(fig.vt, fig.chute.vt) * 1.15 / 10) * 10;
  return (
    <DrawnFade clock={clock} from={0} to={0.42}>
      <VelocityTrace points={fallVtPoints(fig)} vMax={max} tEnd={fig.tEnd} change={fig.chute} />
    </DrawnFade>
  );
}
