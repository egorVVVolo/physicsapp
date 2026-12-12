// FIG: a child on a playground slide (src/physics/energy). The slide is a straight chute of height h and length L,
// with a ladder up to a deck. Played, the child slides down from rest by the model, a = g h ÷ L − F ÷ m, and rests
// at the foot. Two bars at the top to one scale: the GPE the child gives up (TOP) and where it went (BOTTOM): the
// kinetic energy at the foot, ½mv² = mgh − FL, and the work done against friction, FL, which heats the child and the
// chute. The friction force acts up the chute from where the child touches it.
// On the explore screen the slider sets L at the same height and friction: a longer slide takes more energy.
import { Platform } from 'react-native';
import { Circle, G as Group, Line, Path, Rect } from 'react-native-svg';
import { slideAcceleration } from '@/physics/energy';
import { diagramLabel, slideNumbers } from './energy-layout';
import { fixed, sig } from '@/physics/format';
import type { SlideFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/parts';
import { STILL, useLoopTime, type DrawClock } from './anim';
import { ForceArrow, Hatch, MonoLabel } from './draw';
import { Dim, HollowArrow, stage, Tag } from './kit';

export const SLIDE_VB = { w: 340, h: 230 };

const PEN = { ground: [0, 0.25], slide: [0.2, 0.55], child: [0.5, 0.7], bars: [0.66, 0.86], labels: [0.82, 0.98] } as const;
const GROUND = 196;
const K = 28; // one scale on both axes, with room above the child for the energy readings
const XT = 108; // where the chute starts, at the deck
const KF = 0.32; // viewBox units per newton
const KV = 5.5; // viewBox units per m s⁻¹
const BAR = { x: 60, y1: 4, y2: 31, h: 15, w: 270 }; // the energy bars: x, rows, height, the length of the GPE bar
const HOLD = 1.2;
const LEG = 30; // viewBox units from the child's hips to its feet

type Pt = [number, number];

export { slideNumbers };

export const slidePlays = (fig: SlideFig): boolean => fig.play === true;

export function slideParams(fig: SlideFig, live?: number): string {
  if (live !== undefined) return `${fig.m} kg, fixed height and friction`;
  return `m = ${fig.m} kg, h = ${fixed(fig.h, 1)} m, L = ${fixed(fig.L, 1)} m`;
}

type Props = { fig: SlideFig; live?: number; playing: boolean; clock?: DrawClock };

export function SlideFigure({ fig, live, playing, clock = STILL }: Props) {
  const { palette: p, soft } = useTheme();
  const reduced = useReducedMotionPref();
  const n = slideNumbers(fig, live);
  const { L } = n;
  const plays = slidePlays(fig) && live === undefined;
  const a = slideAcceleration(fig.m, fig.h, fig.L, fig.F);
  const tDown = Math.sqrt((2 * fig.L) / a);
  const loop = useLoopTime(plays && playing && !reduced && !clock.on, tDown, 'slide', HOLD);
  const t = plays && !reduced ? loop : tDown;
  const s = plays ? Math.min(fig.L, 0.5 * a * t * t) : L; // how far down the chute the child has gone (the model)
  const v = plays ? Math.min(n.v, a * t) : n.v;
  const atFoot = s >= L - 1e-6;

  const deckY = GROUND - 6 - fig.h * K;
  const run = Math.sqrt(Math.max(0, L * L - fig.h * fig.h)) * K;
  const top: Pt = [XT, deckY];
  const foot: Pt = [XT + run, GROUND - 6];
  const len = Math.hypot(foot[0] - top[0], foot[1] - top[1]);
  const u: Pt = [(foot[0] - top[0]) / len, (foot[1] - top[1]) / len]; // down the chute
  const nrm: Pt = [u[1], -u[0]]; // out of the chute, upwards
  // the child is drawn by the hips, so its legs end on the run-out: the model's distance is scaled onto the chute less a leg
  const along = (s / (plays ? fig.L : L)) * (len - LEG);
  const contact: Pt = [top[0] + u[0] * along, top[1] + u[1] * along];
  const rungs: string[] = [];
  for (let y = GROUND - 14; y > deckY + 4; y -= 13) rungs.push(`M${XT - 30},${y} H${XT - 14}`);
  const post: Pt = [top[0] + run * 0.68, deckY + fig.h * K * 0.68];
  const frictionKnown = fig.friction === 'shown';
  const fLen = frictionKnown ? fig.F * KF : 22;
  const fTip: Pt = [contact[0] - u[0] * fLen, contact[1] - u[1] * fLen];
  const launch: Pt = [contact[0] + 43, contact[1] - 36];
  const speed = fixed(n.v, live === undefined ? 1 : 2);
  const label = [
    `${fig.m} kg from rest, ${fixed(fig.h, 1)} m high on a ${fixed(L, 1)} m slide. Speed at foot ${speed} m/s.`,
    frictionKnown && `Friction ${sig(fig.F)} N up the slide.`,
    fig.heat === 'shown' && `GPE lost ${sig(n.ep)} J. At the foot, kinetic energy ${sig(n.ek)} J and heating ${sig(n.heat)} J.`,
  ].filter(Boolean).join(' ');

  return (
    <Group {...diagramLabel(Platform.OS, label)}>
      {stage(clock, PEN.ground, <Hatch x1={8} x2={332} y={GROUND} color={p.draw} clock={clock} from={PEN.ground[0]} to={PEN.ground[1]} />)}

      {stage(clock, 
        PEN.slide,
        <Group>
          {/* the ladder and the deck with its handrail */}
          <Path d={`M${XT - 32},${GROUND} V${deckY - 22} M${XT - 12},${GROUND} V${deckY}`} stroke={p.draw} strokeWidth={stroke.body} fill="none" />
          <Path d={rungs.join(' ')} stroke={p.draw} strokeWidth={stroke.thin} fill="none" />
          <Rect x={XT - 34} y={deckY} width={34} height={5} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.thin} />
          <Path d={`M${XT - 32},${deckY - 22} H${XT - 12} L${XT - 2},${deckY - 8}`} stroke={p.draw} strokeWidth={stroke.body} fill="none" strokeLinejoin="round" />
          {/* the chute: a surface with a side wall, a support post, a short run-out at the foot */}
          <Path d={`M${top[0]},${top[1]} L${foot[0]},${foot[1]} L${foot[0] + 16},${foot[1]} L${foot[0] + 16},${foot[1] + 5} L${foot[0]},${foot[1] + 5} L${top[0]},${top[1] + 6} Z`} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.body} strokeLinejoin="round" />
          <Line x1={post[0]} y1={post[1] + 5} x2={post[0]} y2={GROUND} stroke={p.draw} strokeWidth={stroke.body} />
        </Group>,
      )}

      {stage(clock, 
        PEN.child,
        <Group transform={`translate(${contact[0]} ${contact[1]}) scale(1.25) translate(${-contact[0]} ${-contact[1]})`}>
          <Child at={contact} u={u} />
        </Group>,
      )}

      {stage(clock, 
        PEN.labels,
        <Group>
          {/* friction up the chute, from where the child touches it */}
          {fig.friction && (
            <Group>
              <ForceArrow x1={contact[0]} y1={contact[1]} x2={fTip[0]} y2={fTip[1]} color={p.force} dashed={!frictionKnown} />
              <Circle cx={contact[0]} cy={contact[1]} r={2.8} fill={p.force} />
              {/* Keep the force value out of the triangle, even on the shortest incline. */}
              <Line x1={contact[0]} y1={contact[1] + 9} x2={contact[0]} y2={205} stroke={p.force} strokeDasharray="3 3" strokeWidth={stroke.thin} />
              <MonoLabel x={contact[0]} y={222} text={frictionKnown ? `F = ${sig(fig.F)} N` : 'F = ?'} color={p.forceText} size={12} />
            </Group>
          )}
          {/* the child's velocity: down the chute while sliding */}
          {v > 0.05 && (
            <Group>
              <HollowArrow from={launch} to={[launch[0] + u[0] * v * KV, launch[1] + u[1] * v * KV]} color={p.draw} weight="thin" />
              {fig.heat === 'shown' && atFoot && <Tag x={Math.min(258, Math.max(202, launch[0]))} y={107} text={`v = ${speed} m s⁻¹`} />}
            </Group>
          )}
          <Dim a={[36, foot[1]]} b={[36, deckY]} text={`${fixed(fig.h, 1)} m`} />
          <Dim a={top} b={foot} offset={-15} />
          <Tag x={top[0] + run * 0.4 - nrm[0] * 15 - 14} y={top[1] + fig.h * K * 0.4 - nrm[1] * 15 + 21} text={`${fixed(L, 1)} m`} />
        </Group>,
      )}

      {stage(clock, PEN.bars, <Bars n={n} heat={fig.heat} />)}
    </Group>
  );
}

/** Two aligned bars. Put values outside variable-width segments: at 7 m only 5.7% is kinetic. */
function Bars({ n, heat }: { n: ReturnType<typeof slideNumbers>; heat: SlideFig['heat'] }) {
  const { palette: p, soft } = useTheme();
  const { x, y1, y2, h, w } = BAR;
  if (heat !== 'shown') {
    // The energy split is the question. Show only the endpoint observations until Check.
    return <Group>
      <MonoLabel x={12} y={23} text="At the top" color={p.label} size={11} anchor="start" />
      <MonoLabel x={12} y={48} text="At rest" color={p.ink} size={13} anchor="start" />
      <MonoLabel x={328} y={23} text="At the foot" color={p.label} size={11} anchor="end" />
      <MonoLabel x={328} y={48} text={`${fixed(n.v, 1)} m s⁻¹`} color={p.ink} size={13} anchor="end" />
    </Group>;
  }
  const split = x + w * n.ek / n.ep;
  const hatch: string[] = [];
  for (let i = split + 3; i + 6 < x + w; i += 7) hatch.push(`M${i},${y2 + h - 2} l6,-12`);
  return (
    <Group>
      <MonoLabel x={x - 9} y={y1 + 16} text="Top" color={p.label} size={11} anchor="end" />
      <MonoLabel x={x - 9} y={y2 + 13} text="Foot" color={p.label} size={11} anchor="end" />
      <Rect x={x} y={y1} width={w} height={21} fill={soft.B.fill} stroke={soft.B.edge} strokeWidth={1.6} />
      <MonoLabel x={x + w / 2} y={y1 + 16} text={`Ep lost ${sig(n.ep)} J`} color={p.ink} size={12} />
      <Rect x={x} y={y2} width={split - x} height={h} fill={soft.A.fill} stroke={soft.A.edge} strokeWidth={1.6} />
      <Rect x={split} y={y2} width={x + w - split} height={h} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.thin} />
      <Path d={hatch.join(' ')} stroke={p.draw} strokeWidth={stroke.hair} opacity={0.55} />
      <MonoLabel x={x} y={65} text={`Ek ${sig(n.ek)} J`} color={p.ink} size={12} anchor="start" />
      <MonoLabel x={x + w} y={65} text={`Heating ${sig(n.heat)} J`} color={p.ink} size={12} anchor="end" />
    </Group>
  );
}

/** A child sitting on the chute, legs out along it, back upright: a pictogram in one soft tone with an edge. */
function Child({ at, u }: { at: Pt; u: Pt }) {
  const { soft } = useTheme();
  const nrm: Pt = [u[1], -u[0]];
  const hip: Pt = [at[0] + nrm[0] * 5.5, at[1] + nrm[1] * 5.5];
  const knee: Pt = [hip[0] + u[0] * 12 + nrm[0] * 3, hip[1] + u[1] * 12 + nrm[1] * 3];
  const ankle: Pt = [hip[0] + u[0] * 23, hip[1] + u[1] * 23];
  const shoulder: Pt = [hip[0] - 3, hip[1] - 17];
  const head: Pt = [shoulder[0] - 1, shoulder[1] - 10];
  const hand: Pt = [knee[0] - 2, knee[1] - 3];
  const limb = (pts: Pt[], w: number) => {
    const d = pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ');
    return (
      <Group>
        <Path d={d} stroke={soft.A.edge} strokeWidth={w + 2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d={d} stroke={soft.A.fill} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Group>
    );
  };
  return (
    <Group>
      {limb([hip, knee, ankle], 5.5)}
      {limb([hip, shoulder], 9)}
      {limb([[shoulder[0] + 1, shoulder[1] + 2], hand], 3.6)}
      <Circle cx={head[0]} cy={head[1]} r={7} fill={soft.A.fill} stroke={soft.A.edge} strokeWidth={1.4} />
    </Group>
  );
}
