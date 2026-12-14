// FIG: bodies and their momentum. Each body has a velocity (hollow arrow, right positive). Once revealed, its momentum
// p = mv (src/physics/momentum) is a solid ink arrow, all to one scale, so a slow heavy body and a fast light one can be
// compared at a glance. One lane per body, or all on one track heading at each other (`shared`) with their total.
import type { ReactNode } from 'react';
import { Circle, Ellipse, G as Group, Path } from 'react-native-svg';
import { momentum, totalMomentum } from '@/physics/momentum';
import { fixed, signed } from '@/physics/format';
import type { BodiesFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { STILL, useTween, type DrawClock } from './anim';
import { ForceArrow } from './draw';
import { HollowArrow, stage, TROLLEY } from './kit';
import { Cart, Label, Rail, face } from './momentum/LabKit';
import { MomentumDrawing } from './MomentumDrawing';

export const BODIES_VB = { w: 340, h: 230 };

const PEN = { ground: [0, 0.35], bodies: [0.25, 0.65], labels: [0.65, 0.95] } as const;
const LANES = [52, 168]; // centre of each body (lanes mode)
const START = 105; // where the arrows start (lanes mode)
const ROOM = 222; // the longest arrow (lanes mode)
const SHARED = { floor: 150, KP: 50, KV: 30 };

const NAMES = { cricket: 'Cricket ball', bowling: 'Bowling ball', trolley: 'Trolley' } as const;
const radius = (look: BodiesFig['bodies'][number]['look']) => (look === 'bowling' ? 43 : look === 'cricket' ? 25 : 0);

type Props = { fig: BodiesFig; clock?: DrawClock };

export function BodiesFigure({ fig, clock = STILL }: Props) {
  const grow = useTween(fig.p === 'shown' ? 1 : 0, fig.p === 'shown' ? 1 : 0, 520);
  const staged = (pen: readonly [number, number], children: ReactNode) => stage(clock, pen, children);
  const details = fig.bodies.map(b => {
    const name = b.look === 'trolley' ? `Trolley ${b.id}` : NAMES[b.look];
    const value = fig.p === 'shown' ? ` Momentum ${signed(momentum(b.m, b.v), 2)} kg m s⁻¹.` : '';
    return `${name}, ${b.m} kg, ${b.v} m/s.${value}`;
  });
  if (fig.total === 'shown') details.push(`Total momentum ${fixed(totalMomentum(fig.bodies), 2)} kg m s⁻¹.`);
  return <MomentumDrawing description={`Positive to the right. ${details.join(' ')}`}>
    {fig.shared ? <Shared fig={fig} grow={grow} stage={staged} /> : <Lanes fig={fig} grow={grow} stage={staged} />}
  </MomentumDrawing>;
}

type Part = { fig: BodiesFig; grow: number; stage: (pen: readonly [number, number], children: ReactNode) => ReactNode };

/** One lane each: the body on the left, its velocity and (revealed) momentum running right, each to one scale. */
function Lanes({ fig, grow, stage }: Part) {
  const { palette: p } = useTheme();
  const ps = fig.bodies.map((b) => momentum(b.m, b.v));
  const kp = ROOM / Math.max(...ps.map(Math.abs));
  const kv = ROOM / Math.max(...fig.bodies.map((b) => Math.abs(b.v)));
  return (
    <Group>
      {fig.bodies.map((b, i) => {
        const y = LANES[i];
        const r = radius(b.look);
        const vLen = b.v * kv;
        const id = i === 0 ? 'A' : 'B';
        return (
          <Group key={b.id}>
            {stage(PEN.ground, <Ellipse cx={48} cy={y + r + 4} rx={r + 6} ry={4} fill={p.label} opacity={.13} />)}
            {stage(PEN.bodies, <Body look={b.look} x={48} y={y} r={r} tone={id} />)}
            {stage(PEN.labels,
              <Group>
                <Label x={START} y={y - 30} text={`${NAMES[b.look]} · ${fixed(b.m, b.m < 1 ? 2 : 1)} kg`} size={17} anchor="start" />
                <Label x={START} y={y + 1} text={`${fixed(b.v, Math.abs(b.v) >= 10 ? 0 : 1)} m/s`} size={25} anchor="start" />
                <HollowArrow from={[START, y + 13]} to={[START + vLen, y + 13]} color={p.ink} weight="track" minLen={4} />
                {fig.p !== undefined && (
                  <Group>
                    {grow > 0.02 && <ForceArrow x1={START} y1={y + 31} x2={START + ps[i] * kp * grow} y2={y + 31} color={p.ink} width={3.5} />}
                    <Label x={START} y={y + 54} text={fig.p === 'shown' ? `p = ${fixed(ps[i], 2)} kg m s⁻¹` : 'p = ?'} size={19} anchor="start" />
                  </Group>
                )}
              </Group>,
            )}
          </Group>
        );
      })}
    </Group>
  );
}

/** All on one track, heading at each other: velocities, momenta (revealed) and the total under the track. */
function Shared({ fig, grow, stage }: Part) {
  const { palette: p } = useTheme();
  const y = SHARED.floor;
  const size = 1.21;
  const total = totalMomentum(fig.bodies);
  const totalText = fig.total === 'shown' ? `Σp = ${Math.abs(total) < 0.005 ? '0' : `${signed(total, 2)} kg m s⁻¹`}` : 'Σp = ?';
  // the first body on the left facing right, the second on the right facing left, a gap between their buffers
  const rears = [24, 316];
  return (
    <Group>
      {stage(PEN.ground, <Rail y={y} />)}
      {fig.bodies.map((b, i) => {
        const facing = i === 0 ? 1 : -1;
        const mid = rears[i] + (facing * TROLLEY.w * size) / 2;
        const pb = momentum(b.m, b.v);
        const vLen = b.v * SHARED.KV;
        return (
          <Group key={b.id}>
            {stage(PEN.bodies, <Cart rear={rears[i]} floor={y} facing={facing} text={`${b.id} ${fixed(b.m, 2)} kg`} buffer="spring" scale={size} tone={i === 0 ? 'A' : 'B'} />)}
            {stage(
              PEN.labels,
              <Group>
                <HollowArrow from={[mid, y - 69]} to={[mid + vLen, y - 69]} color={p.ink} weight="track" minLen={4} />
                <Label x={mid + vLen / 2} y={y - 82} text={`${signed(b.v, 1)} m/s`} color={p.ink} size={24} />
                {fig.p !== undefined && (
                  <Group>
                    {grow > 0.02 && <ForceArrow x1={mid} y1={y - 100} x2={mid + pb * SHARED.KP * grow} y2={y - 100} color={p.ink} width={3.2} />}
                    <Label x={mid + (pb * SHARED.KP) / 2} y={y - 113} text={fig.p === 'shown' ? `p = ${signed(pb, 2)}` : 'p = ?'} color={p.ink} size={15} />
                  </Group>
                )}
              </Group>,
            )}
          </Group>
        );
      })}
      {fig.total !== undefined &&
        stage(
          PEN.labels,
          <Group>
            <Label x={170} y={y + 42} text={totalText} color={p.ink} size={24} />
            {fig.p === 'shown' && <Label x={170} y={y + 67} text="Right is positive" color={p.label} size={14} />}
          </Group>,
        )}
    </Group>
  );
}

/** A cricket ball (small, with a seam) or a bowling ball (large, three recessed finger holes). */
function Body({ look, x, y, r, tone }: { look: BodiesFig['bodies'][number]['look']; x: number; y: number; r: number; tone: 'A' | 'B' }) {
  if (look === 'trolley') return <Cart rear={x - TROLLEY.w / 2} floor={y} facing={1} text="" buffer="none" tone={tone} />;
  const c = face(tone);
  return <Group transform={`translate(${x} ${y}) scale(${r / 32})`}>
    <Circle r={32} fill={c.side} />
    <Circle cx={-3} cy={-3} r={29} fill={c.edge} />
    <Path d="M-31 -5A31 31 0 0 1 28 -12Q24 4 9 10Q-22 23 -31 -5" fill={c.fill} />
    {look === 'cricket'
      ? <Group transform="rotate(-33)">
          <Path d="M-32 0 Q0 26 32 0" fill="none" stroke={c.side} strokeWidth={5} />
          <Path d="M-32 -1 Q0 25 32 -1" fill="none" stroke="#FFFFFF" strokeWidth={2} strokeDasharray="3 2" />
        </Group>
      : [[5, -12], [15, -6], [0, 3]].map(([u, v]) =>
        <Group key={u}>
          <Circle cx={u} cy={v + 1} r={4.8} fill={c.top} />
          <Circle cx={u} cy={v} r={4.6} fill={c.side} />
          <Circle cx={u} cy={v - 1.5} r={3.1} fill="#25324C" />
        </Group>)}
    <Path d="M-24 -10Q-20 -21 -7 -23" stroke="white" opacity={.72} strokeWidth={4} strokeLinecap="round" fill="none" />
  </Group>;
}
