// Towards the wall is positive. Hollow arrows show velocity, solid arrows
// momentum. On the shared scale Δp goes from the open dot to the filled dot.
import { Circle, G as Group, Line, Path } from 'react-native-svg';
import { momentum } from '@/physics/momentum';
import { fixed, signed } from '@/physics/format';
import type { WallFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { STILL, type DrawClock } from './anim';
import { ForceArrow } from './draw';
import { HollowArrow, stage, TROLLEY } from './kit';
import { Cart, EndStop, Label, Rail, berry } from './momentum/LabKit';
import { velocityText, WALL_X, wallClip, wallFrame, wallLedgerReading } from './momentum-frames';
import { MomentumDrawing, useMomentumTime } from './MomentumDrawing';

// Give one lane the same scale as the first of two. Reserving the unused
// second lane can push the entire question onto a separate phone page.
export function wallViewBox(fig?: WallFig) {
  if (fig?.ledger && fig.trolleys.length > 1) return { w: 340, h: 252 };
  return { w: 340, h: fig && !fig.ledger && fig.trolleys.length === 1 ? 134 : 230 };
}

const PEN = { track: [0, 0.35], trolleys: [0.3, 0.7], labels: [0.7, 0.95] } as const;

export function wallParams(fig: WallFig, live?: number): string {
  if (live !== undefined && fig.ledger === 'shown') return 'Compare the two readings';
  return fig.ledger ? 'Right is positive' : 'Positive towards the wall';
}

export const wallPlays = (fig: WallFig): boolean => fig.play === true;

type Props = { fig: WallFig; live?: number; reboundComparison?: boolean; playing: boolean; still?: boolean; clock?: DrawClock; setEnded: (ended: boolean) => void };

export function WallFigure({ fig, live, reboundComparison = false, playing, still = false, clock = STILL, setEnded }: Props) {
  const { palette: p } = useTheme();
  const clip = wallClip(fig, live);
  const time = useMomentumTime(playing && !clock.on && !still && clip.animate, clip.length, `${fig.trolleys.join('')}:${fig.play}`, setEnded);
  const frames = wallFrame(clip, time, still);
  const compact = Boolean(fig.ledger) && frames.length > 1;
  const floors = compact ? [54, 111] : frames.length > 1 ? [94, 200] : fig.ledger ? [105] : [103];
  const zoom = compact ? 1.06 : 1.28;
  const travelScale = compact ? .9 : .81;
  const initial = momentum(fig.m, fig.u);
  const lanes = frames.map(({ id, v, tip, squash, before, after }, i) => {
    const back = WALL_X + (tip - WALL_X) * travelScale - (TROLLEY.buf + TROLLEY.w) * zoom;
    const value = momentum(fig.m, v);
    const hidden = fig.p !== undefined && fig.p !== 'shown';
    const text = hidden ? 'p = ?' : fig.p === 'shown' ? `p = ${signed(value, 2)} kg m s⁻¹` : velocityText(v, before);
    const length = hidden ? Math.sign(v) * 26 : fig.p === 'shown' ? value * 50 : v * 32;
    // The momentum line compares the two endpoints, not the instantaneous p
    // above the cart. It remains usable when a learner pauses and edits the slider.
    const ledger = wallLedgerReading(fig, clip.lanes[i].hit.back, reboundComparison);
    const phase = before ? 'Before' : after ? 'After' : 'Contact';
    // At impact the speed changes too quickly to read (six frames). Keep the
    // arrow live, and show the exact instantaneous reading if paused there.
    const reading = playing && !before && !after ? phase : text;
    const desc = `${id}, ${fixed(fig.m, 2)} kg. ${phase}: ${text}`;
    return { id, back, squash: squash * travelScale / zoom, text: reading, length, ledger, desc: ledger ? `${desc}. ${ledger.spoken}` : desc };
  });

  return (
    <MomentumDrawing description={`Right, towards the wall, is positive. ${lanes.map((l) => l.desc).join('. ')}.`}>
      {stage(clock, PEN.track,
        <Group>
          {floors.map((y) => <Group key={y}>
            <Rail y={y} x={12} end={WALL_X} slim={!!fig.ledger} />
            <EndStop x={WALL_X} y={y} h={compact ? 45 : 70} />
          </Group>)}
        </Group>,
      )}
      {lanes.map(({ id, back, squash, text, length, ledger }, i) => {
        const y = floors[i];
        const majorY = y - 70;
        const arrowX = 268;
        const d = length / 2;
        const contactAge = time - clip.lanes[i].tHit;
        const flash = contactAge / .32;
        const tip = back + (TROLLEY.buf + TROLLEY.w) * zoom;
        const showReturn = !fig.ledger && frames[i].after && frames[i].v < 0;
        return (
          <Group key={id}>
            {/* Only a rebounding buffer opens a visible gap at the wall. */}
            {showReturn && tip < WALL_X && <Path d={`M${tip} ${y - 28 * zoom}H${WALL_X}`}
              stroke={p.label} strokeWidth={2.2} strokeDasharray="2 7" strokeLinecap="round" />}
            {!still && clip.animate && flash > 0 && flash < 1 && <Circle
              cx={WALL_X} cy={y - 28 * zoom} r={6 + 25 * flash} fill="none"
              stroke={berry.face} strokeWidth={4 * (1 - flash)} opacity={1 - flash} />}
            {stage(clock, PEN.trolleys,
              <Cart rear={back} floor={y} facing={1} text={`${id} · ${fixed(fig.m, 2)} kg`}
                buffer={id === 'A' ? 'spring' : 'putty'} squashed={squash} tone={id} scale={zoom} />,
            )}
            {!compact && stage(clock, PEN.labels,
              <Group>
                <Label x={12} y={majorY + 1} text={frames.length > 1 ? `${id} · ${text}` : text} anchor="start" size={23} />
                {Math.abs(length) < 1 ? (
                  <Circle cx={arrowX} cy={majorY - 6} r={5} fill={p.ink} />
                ) : fig.p === undefined ? (
                  <HollowArrow from={[arrowX - d, majorY - 6]} to={[arrowX + d, majorY - 6]} color={p.ink} weight="track" />
                ) : (
                  <ForceArrow x1={arrowX - d} y1={majorY - 6} x2={arrowX + d} y2={majorY - 6} color={p.ink} width={4.5} dashed={fig.p !== 'shown'} />
                )}
              </Group>,
            )}
            {fig.ledger && stage(clock, PEN.labels,
              <LedgerRow id={id} y={compact ? 182 + 42 * i : 183} initial={initial} change={ledger?.change} label={ledger?.label}
                reboundComparison={reboundComparison} tickLabels={i === lanes.length - 1} />,
            )}
          </Group>
        );
      })}
      {fig.ledger && stage(clock, PEN.labels,
        <Group transform={`translate(0 ${compact ? 8 : 4})`}>
          <Label x={9} y={126} text="p / (kg m s⁻¹)" color={p.label} size={14} anchor="start" />
          <Circle cx={174} cy={121} r={4} fill={p.paper} stroke={p.ink} strokeWidth={stroke.body} />
          <Label x={185} y={126} text="Before" color={p.label} size={14} anchor="start" />
          <Circle cx={269} cy={121} r={4} fill={p.ink} />
          <Label x={280} y={126} text="After" color={p.label} size={14} anchor="start" />
        </Group>,
      )}
    </MomentumDrawing>
  );
}

type RowProps = { id: string; y: number; initial: number; change?: number; label?: string; reboundComparison: boolean; tickLabels: boolean };

function LedgerRow({ id, y, initial, change, label = 'Δp = ?', reboundComparison, tickLabels }: RowProps) {
  const { palette: p, level } = useTheme();
  const changeColor = level(berry).text;
  const X = (v: number) => 179 + 110 * v;
  const x = X(initial);
  const end = change === undefined ? x : X(initial + change);
  const arrow = <ForceArrow x1={x} y1={y - 10} x2={end} y2={y - 10} color={changeColor} width={4.5} />;
  const reading = <Label x={change === undefined ? X(0) : (x + end) / 2} y={y - 20} text={label} color={p.ink} size={19} />;
  return (
    <Group testID={reboundComparison ? 'rebound-ledger' : undefined}>
      <Label x={17} y={y + 3} text={id} color={p.ink} size={14} />
      <Line x1={X(-1.2)} y1={y} x2={X(1.2)} y2={y} stroke={p.label} strokeWidth={stroke.thin} />
      {[-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2].map((v) => (
        <Group key={v}>
          <Line x1={X(v)} y1={y - 4} x2={X(v)} y2={y + 4} stroke={p.label} strokeWidth={v === 0 ? 2 : 1} />
          {tickLabels && (v === 0 || Math.abs(v) === 1.2) && <Label x={X(v)} y={y + 18} text={v === 0 ? '0' : signed(v, 1)} color={p.label} size={14} />}
        </Group>
      ))}
      {change !== undefined && (
        <Group>
          <Circle cx={x} cy={y} r={4} fill={p.paper} stroke={p.ink} strokeWidth={stroke.body} testID={reboundComparison ? 'rebound-ledger-before' : undefined} />
          {reboundComparison ? <Group testID="rebound-ledger-change">{arrow}</Group> : arrow}
          <Circle cx={end} cy={y} r={4.5} fill={changeColor} testID={reboundComparison ? 'rebound-ledger-after' : undefined} />
        </Group>
      )}
      {reboundComparison ? <Group testID="rebound-ledger-reading">{reading}</Group> : reading}
    </Group>
  );
}
