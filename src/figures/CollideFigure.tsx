// Two trolleys on the same rail. Hollow arrows show velocity. Signed momentum
// segments below are added head-to-tail, never drawn as forces on a trolley.
import { Circle, G as Group, Line } from 'react-native-svg';
import { momentum } from '@/physics/momentum';
import { fixed, signed } from '@/physics/format';
import type { CollideFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { STILL, useLoopTime, type DrawClock } from './anim';
import { ForceArrow, Hatch, MonoLabel } from './draw';
import { HollowArrow, stage, TROLLEY, Trolley } from './kit';
import { collisionBodies, collisionClip, collisionFrame, velocityText } from './momentum-frames';
import { MomentumDrawing } from './MomentumDrawing';

export const COLLIDE_VB = { w: 340, h: 230 };

const PEN = { track: [0, 0.35], trolleys: [0.3, 0.7], labels: [0.7, 0.95] } as const;

export function collideParams(fig: CollideFig, live?: number): string {
  if (live === undefined || !fig.massRange || fig.play !== true) return fig.header;
  return `v after ${velocityText(collisionBodies(fig, live)[0].v)} · + →`;
}

export const collidePlays = (fig: CollideFig) => fig.play !== undefined && (fig.join !== 'apart' || fig.play === true);

type Props = { fig: CollideFig; live?: number; playing: boolean; still?: boolean; clock?: DrawClock };

export function CollideFigure({ fig, live, playing, still = false, clock = STILL }: Props) {
  const { palette: p } = useTheme();
  const clip = collisionClip(fig, live);
  const [a, b] = clip.bodies;
  // The slider changes the experiment at the same instant, even while paused.
  const loop = useLoopTime(playing && !clock.on && !still && clip.animate, clip.length, `${fig.join}:${b.id}:${fig.play}`, fig.play === true ? 1.4 : 0.5);
  const frame = collisionFrame(clip, loop, still);
  const { tipA, faceB, squash, vA, vB, after, before } = frame;
  const floor = fig.ledger ? 94 : 149;
  const left = tipA - TROLLEY.buf - TROLLEY.w;
  const right = faceB + TROLLEY.w;
  const xA = left + TROLLEY.w / 2;
  const xB = right - TROLLEY.w / 2;
  const common = fig.join === 'stick' && after;
  const known = fig.ledger === 'shown';
  const initial = [momentum(a.m, a.u), momentum(b.m, b.u)];
  const final = [momentum(a.m, vA), momentum(b.m, vB)];
  const caption = clip.bodies.map((body, i) => {
    const v = i ? vB : vA;
    return `${body.id}, ${fixed(body.m, 2)} kg, ${velocityText(v, before)}`;
  }).join('. ');
  const total = known ? ` Total before ${sumText(initial)}${after ? `, after ${sumText(final)}` : ''} kg m s⁻¹.` : '';
  return (
    <MomentumDrawing description={`Right is positive. ${before ? 'Before' : after ? 'After' : 'During contact'}: ${caption}.${total}`}>
      {stage(clock, PEN.track, <Hatch x1={8} x2={332} y={floor} color={p.draw} />)}
      {stage(clock, PEN.trolleys,
        <Group>
          <Trolley rear={left} floor={floor} facing={1} text={`${a.id} ${fixed(a.m, 2)} kg`} buffer={fig.join === 'stick' ? 'putty' : 'spring'} squashed={squash} tone="A" />
          <Trolley rear={right} floor={floor} facing={-1} text={`${b.id} ${fixed(b.m, 2)} kg`} buffer="none" tone="B" />
        </Group>,
      )}
      {stage(clock, PEN.labels,
        <Group>
          {common ? (
            <Velocity x={(xA + xB) / 2} y={floor - 60} v={vA} shared />
          ) : (
            <Group>
              {!before && !after && <MonoLabel x={(xA + xB) / 2} y={floor - 74} text="Contact" color={p.label} size={14} />}
              <Velocity x={xA} y={floor - 60} v={vA} before={before} contact={!before && !after} />
              <Velocity x={xB} y={floor - 60} v={vB} before={before} contact={!before && !after} />
            </Group>
          )}
          {fig.ledger && <Ledger ids={[a.id, b.id]} initial={known ? initial : undefined} final={known && after ? final : undefined} />}
        </Group>,
      )}
    </MomentumDrawing>
  );
}

function Velocity({ x, y, v, before, shared, contact }: { x: number; y: number; v: number; before?: boolean; shared?: boolean; contact?: boolean }) {
  const { palette: p } = useTheme();
  const len = Math.sign(v) * Math.max(12, Math.abs(v) * 32);
  const label = shared ? `Together: ${velocityText(v)}` : velocityText(v, before);
  return (
    <Group>
      {Math.abs(v) > 1e-8 && <HollowArrow from={[x - len / 2, y]} to={[x + len / 2, y]} color={p.ink} weight="track" />}
      {!contact && <MonoLabel x={x} y={y - 14} text={label} color={p.ink} size={14} />}
    </Group>
  );
}

const sum = (ps: number[]) => ps[0] + ps[1];
const sumText = (ps: number[]) => Math.abs(sum(ps)) < 0.005 ? '0' : signed(sum(ps), 2);
const X0 = 110;
const X1 = 319;

/** The apparatus uses one fixed scale, independent of any concealed result.
 * Direction and the labelled row distinguish the two bodies even in monochrome. */
function Ledger({ ids, initial, final }: { ids: string[]; initial?: number[]; final?: number[] }) {
  const { palette: p } = useTheme();
  const X = (v: number) => X0 + (X1 - X0) * (v + 0.8) / 2;
  return (
    <Group>
      {initial && final && <Line x1={X(sum(initial))} y1={139} x2={X(sum(final))} y2={204} stroke={p.label} strokeDasharray="3 4" strokeWidth={stroke.thin} />}
      {[initial, final].map((ps, i) => {
        const y = 116 + 52 * i;
        return (
          <Group key={i}>
            <MonoLabel x={6} y={y + 5} text={i ? 'After' : 'Before'} color={p.label} size={14} anchor="start" />
            <MonoLabel x={6} y={y + 27} text={ps ? `Σp ${sumText(ps)}` : initial ? 'Σp …' : 'Σp ?'} color={p.ink} size={14} anchor="start" />
            {ids.map((id, j) => (
              <Group key={id}>
                <MonoLabel x={91} y={y + j * 22 + 5} text={id} color={p.ink} size={14} />
                <Line x1={X0} y1={y + j * 22} x2={X1} y2={y + j * 22} stroke={p.draw} strokeWidth={stroke.hair} opacity={0.45} />
                <Line x1={X(0)} y1={y + j * 22 - 4} x2={X(0)} y2={y + j * 22 + 4} stroke={p.label} strokeWidth={stroke.thin} />
              </Group>
            ))}
            {ps && (
              <Group>
                <Line x1={X(ps[0])} y1={y} x2={X(ps[0])} y2={y + 22} stroke={p.label} strokeWidth={stroke.thin} strokeDasharray="2 3" />
                <Segment x1={X(0)} x2={X(ps[0])} y={y} />
                <Segment x1={X(ps[0])} x2={X(sum(ps))} y={y + 22} />
              </Group>
            )}
          </Group>
        );
      })}
      <MonoLabel x={6} y={222} text="kg m s⁻¹" color={p.label} size={14} anchor="start" />
      <Line x1={X0} y1={204} x2={X1} y2={204} stroke={p.label} strokeWidth={stroke.thin} />
      {[-0.8, -0.4, 0, 0.4, 0.8, 1.2].map((v) => (
        <Group key={v}>
          <Line x1={X(v)} y1={201} x2={X(v)} y2={207} stroke={p.label} strokeWidth={stroke.thin} />
          <MonoLabel x={X(v)} y={223} text={v === 0 ? '0' : signed(v, 1)} color={p.label} size={14} />
        </Group>
      ))}
    </Group>
  );
}

function Segment({ x1, x2, y }: { x1: number; x2: number; y: number }) {
  const { palette: p } = useTheme();
  return Math.abs(x2 - x1) < 1
    ? <Circle cx={x1} cy={y} r={3.5} fill={p.ink} />
    : <ForceArrow x1={x1} y1={y} x2={x2} y2={y} color={p.ink} width={3} />;
}
