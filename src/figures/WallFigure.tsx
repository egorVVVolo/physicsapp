// Towards the wall is positive. Hollow arrows show velocity, solid arrows
// momentum. On the shared scale Δp goes from the open dot to the filled dot.
import { Circle, G as Group, Line, Rect } from 'react-native-svg';
import { momentum, momentumChange } from '@/physics/momentum';
import { fixed, signed } from '@/physics/format';
import type { WallFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { STILL, type DrawClock } from './anim';
import { ForceArrow, MonoLabel } from './draw';
import { HollowArrow, stage, TROLLEY, Trolley } from './kit';
import { velocityText, WALL_X, wallClip, wallFrame } from './momentum-frames';
import { MomentumDrawing, useMomentumTime } from './MomentumDrawing';

// Give one lane the same scale as the first of two. Reserving the unused
// second lane can push the entire question onto a separate phone page.
export function wallViewBox(fig?: WallFig) {
  return { w: 340, h: fig && !fig.ledger && fig.trolleys.length === 1 ? 134 : 230 };
}

const PEN = { track: [0, 0.35], trolleys: [0.3, 0.7], labels: [0.7, 0.95] } as const;

export function wallParams(fig: WallFig, live?: number): string {
  if (live !== undefined && fig.ledger === 'shown') return `Δp ${signed(momentumChange(fig.m, fig.u, -live), 2)} kg m s⁻¹ · + →`;
  return `${fixed(fig.m, 2)} kg · u ${fixed(fig.u, 1)} m s⁻¹ · + →`;
}

export const wallPlays = (fig: WallFig): boolean => fig.play === true;

type Props = { fig: WallFig; live?: number; playing: boolean; still?: boolean; clock?: DrawClock; setEnded: (ended: boolean) => void };

export function WallFigure({ fig, live, playing, still = false, clock = STILL, setEnded }: Props) {
  const { palette: p, soft } = useTheme();
  const clip = wallClip(fig, live);
  const time = useMomentumTime(playing && !clock.on && !still && clip.animate, clip.length, `${fig.trolleys.join('')}:${fig.play}`, setEnded);
  const frames = wallFrame(clip, time, still);
  const compact = Boolean(fig.ledger) && frames.length > 1;
  const floors = compact ? [52, 105] : frames.length > 1 ? [94, 189] : fig.ledger ? [96] : [94];
  const last = floors[floors.length - 1];
  const top = floors[0] - (compact ? 49 : 61);
  const initial = momentum(fig.m, fig.u);
  const lanes = frames.map(({ id, v, tip, squash, before, after }, i) => {
    const back = tip - TROLLEY.buf - TROLLEY.w;
    const value = momentum(fig.m, v);
    const hidden = fig.p !== undefined && fig.p !== 'shown';
    const text = hidden ? 'p = ?' : fig.p === 'shown' ? `p = ${signed(value, 2)} kg m s⁻¹` : velocityText(v, before);
    const length = hidden ? Math.sign(v) * 26 : fig.p === 'shown' ? value * 50 : v * 32;
    // The momentum line compares the two endpoints, not the instantaneous p
    // above the cart. It remains usable when a learner pauses and edits the slider.
    const change = fig.ledger === 'shown' ? momentumChange(fig.m, fig.u, -clip.lanes[i].hit.back) : undefined;
    const phase = before ? 'Before' : after ? 'After' : 'Contact';
    // At impact the speed changes too quickly to read (six frames). Keep the
    // arrow live, and show the exact instantaneous reading if paused there.
    const reading = playing && !before && !after ? phase : fig.p === 'shown' ? `${phase}: ${text}` : text;
    const desc = `${id}, ${fixed(fig.m, 2)} kg. ${phase}: ${text}`;
    return { id, back, squash, text: reading, length, change, desc: change === undefined ? desc : `${desc}. Change ${signed(change, 2)} kg m s⁻¹` };
  });

  return (
    <MomentumDrawing description={`Right, towards the wall, is positive. ${lanes.map((l) => l.desc).join('. ')}.`}>
      {stage(clock, PEN.track,
        <Group>
          {floors.map((y) => <Line key={y} x1={8} y1={y} x2={WALL_X} y2={y} stroke={p.draw} strokeWidth={stroke.body} />)}
          <Rect x={WALL_X} y={top} width={12} height={last - top + 1} rx={3} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.body} />
          {!fig.ledger && <MonoLabel x={170} y={last + 27} text="Positive → towards the wall" color={p.label} size={14} />}
        </Group>,
      )}
      {lanes.map(({ id, back, squash, text, length, change }, i) => {
        const y = floors[i];
        // A single translation carries the trolley and its signed arrow.
        // Keep the longer momentum readout fixed above the lane.
        const x = TROLLEY.w / 2;
        const x1 = x - length / 2;
        const x2 = x + length / 2;
        return (
          <Group key={id}>
            <Group transform={`translate(${back},0)`}>
              {stage(clock, PEN.trolleys,
                <Trolley rear={0} floor={y} facing={1} text={`${id} ${fixed(fig.m, 2)} kg`} buffer={id === 'A' ? 'spring' : 'putty'} squashed={squash} tone={id} />,
              )}
              {!compact && stage(clock, PEN.labels,
                <Group>
                  {fig.p !== 'shown' && <MonoLabel x={x} y={y - 74} text={text} color={p.ink} size={14} />}
                  {Math.abs(length) < 1 ? (
                    <Circle cx={x} cy={y - 60} r={3} fill={p.ink} />
                  ) : fig.p === undefined ? (
                    <HollowArrow from={[x1, y - 60]} to={[x2, y - 60]} color={p.ink} weight="track" />
                  ) : (
                    <ForceArrow x1={x1} y1={y - 60} x2={x2} y2={y - 60} color={p.ink} width={3} dashed={fig.p !== 'shown'} />
                  )}
                </Group>,
              )}
            </Group>
            {!compact && fig.p === 'shown' && stage(clock, PEN.labels,
              <MonoLabel x={164} y={y - 74} text={text} color={p.ink} size={14} />,
            )}
            {fig.ledger && stage(clock, PEN.labels,
              <LedgerRow id={id} y={compact ? 166 + 39 * i : 183} initial={initial} change={change} tickLabels={i === lanes.length - 1} />,
            )}
          </Group>
        );
      })}
      {fig.ledger && stage(clock, PEN.labels,
        <Group>
          <MonoLabel x={9} y={126} text="p · kg m s⁻¹" color={p.label} size={14} anchor="start" />
          <Circle cx={174} cy={121} r={4} fill={p.paper} stroke={p.ink} strokeWidth={stroke.body} />
          <MonoLabel x={185} y={126} text="Before" color={p.label} size={14} anchor="start" />
          <Circle cx={269} cy={121} r={4} fill={p.ink} />
          <MonoLabel x={280} y={126} text="After" color={p.label} size={14} anchor="start" />
        </Group>,
      )}
    </MomentumDrawing>
  );
}

type RowProps = { id: string; y: number; initial: number; change?: number; tickLabels: boolean };

function LedgerRow({ id, y, initial, change, tickLabels }: RowProps) {
  const { palette: p } = useTheme();
  const X = (v: number) => 179 + 110 * v;
  const x = X(initial);
  const end = change === undefined ? x : X(initial + change);
  return (
    <Group>
      <MonoLabel x={17} y={y + 3} text={id} color={p.ink} size={14} />
      <Line x1={X(-1.2)} y1={y} x2={X(1.2)} y2={y} stroke={p.label} strokeWidth={stroke.thin} />
      {[-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2].map((v) => (
        <Group key={v}>
          <Line x1={X(v)} y1={y - 4} x2={X(v)} y2={y + 4} stroke={p.label} strokeWidth={v === 0 ? 2 : 1} />
          {tickLabels && <MonoLabel x={X(v)} y={y + 18} text={v === 0 ? '0' : signed(v, 1)} color={p.label} size={14} />}
        </Group>
      ))}
      {change !== undefined && (
        <Group>
          <Circle cx={x} cy={y} r={4} fill={p.paper} stroke={p.ink} strokeWidth={stroke.body} />
          <ForceArrow x1={x} y1={y - 10} x2={end} y2={y - 10} color={p.ink} width={2.6} />
          <Circle cx={end} cy={y} r={4} fill={p.ink} />
        </Group>
      )}
      <MonoLabel x={change === undefined ? X(0) : (x + end) / 2} y={y - 18} text={change === undefined ? 'Δp = ?' : `Δp = ${signed(change, 2)}`} color={p.ink} size={14} />
    </Group>
  );
}
