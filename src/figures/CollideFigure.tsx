// Two trolleys on the same rail. Hollow arrows show velocity. Signed momentum
// segments below are added head-to-tail, never drawn as forces on a trolley.
import { useContext } from 'react';
import { Circle, G as Group, Line, Rect } from 'react-native-svg';
import { momentum } from '@/physics/momentum';
import { fixed, signed } from '@/physics/format';
import type { CollideFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { STILL, type DrawClock } from './anim';
import { ForceArrow, SheetScale } from './draw';
import { HollowArrow, stage, TROLLEY } from './kit';
import { Cart, Label, Rail } from './momentum/LabKit';
import { collisionClip, collisionFrame, velocityText } from './momentum-frames';
import { MomentumDrawing, useMomentumTime } from './MomentumDrawing';

export const COLLIDE_VB = { w: 340, h: 230 };

const PEN = { track: [0, 0.35], trolleys: [0.3, 0.7], labels: [0.7, 0.95] } as const;

export function collideParams(fig: CollideFig, live?: number): string {
  return live !== undefined && fig.massRange && fig.play === true ? 'Right is positive' : fig.header;
}

export const collidePlays = (fig: CollideFig) => fig.play !== undefined && (fig.join !== 'apart' || fig.play === true);

type Props = { fig: CollideFig; live?: number; playing: boolean; still?: boolean; clock?: DrawClock; setEnded: (ended: boolean) => void };

export function CollideFigure({ fig, live, playing, still = false, clock = STILL, setEnded }: Props) {
  const { palette: p, soft } = useTheme();
  const clip = collisionClip(fig, live);
  const [a, b] = clip.bodies;
  // The slider changes the experiment at the same instant, even while paused.
  const time = useMomentumTime(playing && !clock.on && !still && clip.animate, clip.length, `${fig.join}:${b.id}:${fig.play}`, setEnded);
  const frame = collisionFrame(clip, time, still);
  const { tipA, faceB, squash, vA, vB, after, before } = frame;
  const floor = fig.ledger ? 96 : 139;
  const size = 1.2;
  const close = (x: number) => 170 + (x - 170) * .74;
  const left = close(tipA) - (TROLLEY.buf + TROLLEY.w) * size;
  const right = close(faceB) + TROLLEY.w * size;
  const xA = left + TROLLEY.w * size / 2;
  const xB = right - TROLLEY.w * size / 2;
  const common = fig.join === 'stick' && after;
  const known = fig.ledger === 'shown';
  const directions = fig.markDirections && before && !fig.ledger;
  const initial = [momentum(a.m, a.u), momentum(b.m, b.u)];
  const final = [momentum(a.m, vA), momentum(b.m, vB)];
  const caption = clip.bodies.map((body, i) => {
    const v = i ? vB : vA;
    return `${body.id}, ${fixed(body.m, 2)} kg, ${velocityText(v, before)}`;
  }).join('. ');
  const total = known ? ` Total before ${sumText(initial)}${after ? `, after ${sumText(final)}` : ''} kg m s⁻¹.` : '';
  return (
    <MomentumDrawing description={`Right is positive. ${before ? 'Before' : after ? 'After' : 'During contact'}: ${caption}.${total}`}>
      {stage(clock, PEN.track, <Rail y={floor} slim={!!fig.ledger} />)}
      {stage(clock, PEN.trolleys,
        <Group>
          <Cart rear={left} floor={floor} facing={1} text={`${a.id} ${fixed(a.m, 2)} kg`} buffer={fig.join === 'stick' ? 'putty' : 'spring'} squashed={squash * .74 / size} tone="A" scale={size} />
          <Cart rear={right} floor={floor} facing={-1} text={`${b.id} ${fixed(b.m, 2)} kg`} buffer="none" tone="B" scale={size} />
        </Group>,
      )}
      {stage(clock, PEN.labels,
        <Group>
          {common ? (
            <Velocity x={(xA + xB) / 2} y={floor - 63} v={vA} shared />
          ) : (
            <Group>
              {!before && !after && <Label x={(xA + xB) / 2} y={floor - 74} text="Contact" color={p.label} size={14} />}
              <Velocity x={xA} y={floor - 63} v={vA} before={before} contact={!before && !after} highlight={directions ? soft.A : undefined} />
              <Velocity x={xB} y={floor - 63} v={vB} before={before} contact={!before && !after} highlight={directions ? soft.B : undefined} />
            </Group>
          )}
          {!fig.ledger && !directions && <Group>
            <Label x={170} y={194} size={16} color={p.label}
              text={fig.join === 'apart' ? before ? 'Compressed spring' : 'Spring released' : fig.join === 'stick' ? before ? 'Before contact' : after ? 'One shared velocity' : 'Contact' : 'Spring buffer'} />
          </Group>}
          {fig.ledger && <Ledger ids={[a.id, b.id]} initial={known ? initial : undefined} final={known && after ? final : undefined} />}
        </Group>,
      )}
    </MomentumDrawing>
  );
}

function Velocity({ x, y, v, before, shared, contact, highlight }: {
  x: number; y: number; v: number; before?: boolean; shared?: boolean; contact?: boolean;
  highlight?: { edge: string; fill: string };
}) {
  const { palette: p } = useTheme();
  const len = Math.sign(v) * Math.max(12, Math.abs(v) * 32);
  // Once joined, the pair has one signed reading. Giving it the full strip
  // above the putty avoids squeezing a second tiny speed arrow underneath.
  if (shared) return <Label x={Math.max(126, Math.min(214, x))} y={y - 5}
    text={`Together: ${velocityText(v)}`} color={p.ink} size={23} />;
  const xLabel = Math.max(59, Math.min(281, x));
  return (
    <Group>
      {highlight && <Group>
        <Rect x={xLabel - 63} y={y - 36} width={126} height={32} rx={10} fill={highlight.fill} fillOpacity={0.45} />
        <Label x={xLabel} y={y + 118} text={v > 0 ? 'Right (+)' : v < 0 ? 'Left (−)' : 'At rest'} color={highlight.edge} size={21} />
      </Group>}
      {Math.abs(v) > 1e-8 ? <HollowArrow from={[x - len / 2, y]} to={[x + len / 2, y]} color={highlight?.edge ?? p.ink} weight="track" />
        : <Circle cx={x} cy={y} r={4.5} fill={p.ink} />}
      {!contact && <Label x={xLabel} y={y - 11} text={velocityText(v, before)} color={p.ink} size={21} />}
    </Group>
  );
}

const sum = (ps: number[]) => ps[0] + ps[1];
const sumText = (ps: number[]) => Math.abs(sum(ps)) < 0.005 ? '0' : signed(sum(ps), 2);

/** The apparatus uses one fixed scale, independent of any concealed result.
 * Direction and the labelled row distinguish the two bodies even in monochrome. */
function Ledger({ ids, initial, final }: { ids: string[]; initial?: number[]; final?: number[] }) {
  const { palette: p } = useTheme();
  // Set the signed number on its own line. The extra size does not take
  // horizontal room from the cart IDs or from their shared momentum scale.
  const scale = useContext(SheetScale);
  const narrow = scale > 0 && scale < 0.8;
  const x0 = narrow ? 135 : 110, x1 = narrow ? 313 : 319;
  const first = narrow ? 111 : 116, row = narrow ? 27 : 22;
  const X = (v: number) => x0 + (x1 - x0) * (v + 0.8) / 2;
  return (
    <Group>
      {initial && final && <Line x1={X(sum(initial))} y1={first + row + 1} x2={X(sum(final))} y2={204} stroke={p.label} strokeDasharray="3 4" strokeWidth={stroke.thin} />}
      {[initial, final].map((ps, i) => {
        const y = first + (narrow ? 2 * row : 52) * i;
        return (
          <Group key={i}>
            <Label x={6} y={y + 3} text={i ? 'Σp after' : 'Σp before'} color={p.label} size={15} anchor="start" />
            <Label x={6} y={y + row + 10} text={ps ? sumText(ps) : initial ? '…' : '?'} color={p.ink} size={23} anchor="start" />
            {ids.map((id, j) => (
              <Group key={id}>
                <Label x={x0 - 19} y={y + j * row + 5} text={id} color={p.ink} size={14} />
                <Line x1={x0} y1={y + j * row} x2={x1} y2={y + j * row} stroke={p.draw} strokeWidth={stroke.hair} opacity={0.45} />
                <Line x1={X(0)} y1={y + j * row - 4} x2={X(0)} y2={y + j * row + 4} stroke={p.label} strokeWidth={stroke.thin} />
              </Group>
            ))}
            {ps && (
              <Group>
                <Line x1={X(ps[0])} y1={y} x2={X(ps[0])} y2={y + row} stroke={p.label} strokeWidth={stroke.thin} strokeDasharray="2 3" />
                <Segment tone="A" x1={X(0)} x2={X(ps[0])} y={y} />
                <Segment tone="B" x1={X(ps[0])} x2={X(sum(ps))} y={y + row} />
              </Group>
            )}
          </Group>
        );
      })}
      <Label x={6} y={narrow ? 224 : 222} text="kg m s⁻¹" color={p.label} size={14} anchor="start" />
      <Line x1={x0} y1={204} x2={x1} y2={204} stroke={p.label} strokeWidth={stroke.thin} />
      {[-0.8, -0.4, 0, 0.4, 0.8, 1.2].map((v) => (
        <Group key={v}>
          <Line x1={X(v)} y1={201} x2={X(v)} y2={207} stroke={p.label} strokeWidth={stroke.thin} />
          {(!narrow || v === -0.8 || v === 0 || v === 1.2) &&
            <Label x={X(v)} y={narrow ? 224 : 223} text={v === 0 ? '0' : signed(v, 1)} color={p.label} size={14} />}
        </Group>
      ))}
    </Group>
  );
}

function Segment({ x1, x2, y, tone }: { x1: number; x2: number; y: number; tone: 'A' | 'B' }) {
  const { soft } = useTheme();
  const color = soft[tone].edge;
  return Math.abs(x2 - x1) < 1
    ? <Circle cx={x1} cy={y} r={3.5} fill={color} />
    : <ForceArrow x1={x1} y1={y} x2={x2} y2={y} color={color} width={5} />;
}
