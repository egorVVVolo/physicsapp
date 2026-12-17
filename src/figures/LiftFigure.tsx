import { Circle, G as Group, Path, Rect } from 'react-native-svg';
import { G, position, velocity } from '@/physics/kinematics';
import { normalInLift, scaleKg, weight } from '@/physics/dynamics';
import { fixed, signed } from '@/physics/format';
import { CANDIDATE_IDS, type LiftFig } from '@/content/types';
import { STILL } from './anim';
import { liftMood, moodOf } from './story/mood';
import { AccChevrons, DrawnFade, MotionArrow } from './draw';
import { type TapProps, type TapTarget } from './Sheet';
import { TapBoxes } from './kit';
import { MomentumDrawing, useMomentumTime } from './MomentumDrawing';
import { Cabin } from './forces/LiftRig';
import { Note, Vector, useRig, type Clip } from './forces/Studio';

export const LIFT_VB = { w: 340, h: 270 };
const UPPER = 138, WLEN = 74;
const CX = { shorter: 190, equal: 247, longer: 304 };
const CHOICE = { shorter: 0.6, equal: 1, longer: 1.4 };

export function liftMoves(fig: LiftFig, a: number) {
  return fig.comparisonSpeed === undefined && (!!fig.motion || Math.abs(a) > 1e-9);
}
export function liftShiftX(fig: LiftFig) {
  return fig.forces.length || fig.candidates ? 0 : fig.motion || fig.showAcc ? 40 : 86;
}

export function liftParams(fig: LiftFig, a: number, live: boolean) {
  if (fig.comparisonSpeed !== undefined) {
    return `Each rider: ${fig.m} kg`;
  }
  if (fig.scaleFocus) return 'Scale at rest';
  if (fig.schematicForces && fig.unknownN) return 'Direction only · not to scale';
  return `m = ${fig.m} kg` + (fig.showG ? `, g = ${G} N kg⁻¹` : '') + (fig.motion && fig.showAcc && !live ? `, a = ${signed(a, 1)} m/s²` : '');
}

export function liftTargets(fig: LiftFig): TapTarget[] {
  return fig.candidates ? CANDIDATE_IDS.map(id => {
    const h = WLEN * CHOICE[id];
    return { id, x: CX[id] - 28, y: UPPER - h - 15, w: 56, h: h + 24, label: `${id} N arrow` };
  }) : [];
}

/** Match the one-second window of the single lift, including in still mode.
 * The violet arrows show the final velocities; the blue pushes remain equal. */
function LiftComparison({ speed, mass, a }: { speed: number; mass: number; a: number }) {
  const { p, violet } = useRig();
  const n = normalInLift(mass, a), kg = scaleKg(n);
  const rides = [speed, -speed].map(u => ({ u, v: velocity(1, { s0: 0, u, a }) }));
  const description = `In one second, velocities change from ${speed} to ${rides[0].v} and from ${-speed} to ${rides[1].v} metres per second. Both scales read ${fixed(kg, 1)} kilograms.`;
  return <MomentumDrawing description={description}>
    <Path d="M170 11v224" stroke={p.paperLine} strokeWidth={2} />
    {rides.map(({ u, v }, i) => {
      const x = i === 0 ? 83 : 257;
      return <Group key={i}>
        <Group transform={`translate(${x} 15) scale(0.82)`}>
          <Cabin x={0} mood={moodOf(a)} kg={kg} inset={0.82} />
        </Group>
        <MotionArrow x={x - 71} y={119} length={20 * Math.abs(v)} dir={v > 0 ? 'up' : 'down'} color={violet.text} />
        <Vector x1={x + 67} y1={154} x2={x + 67} y2={154 - n * 0.095} color={p.force} />
        <Note x={x + 67} y={143 - n * 0.095} size={21} ink={p.forceText}>N</Note>
        <Note primary x={x} y={231} ink={violet.text}>{`${signed(u, 0)} → ${signed(v, 0)} m/s`}</Note>
      </Group>;
    })}
    <Note x={170} y={260} size={19} ink={p.label}>Velocity over 1 s</Note>
  </MomentumDrawing>;
}

type Props = Clip & { fig: LiftFig; a: number; tap?: TapProps; prev?: LiftFig; shift?: number };

export function LiftFigure({ fig, a, tap, clock = STILL, shift, playing, still, setEnded }: Props) {
  const { p, violet } = useRig();
  const moving = liftMoves(fig, a);
  const u = fig.motion?.u ?? 0;
  // A one-second sample is short enough that neither braking example reverses.
  // Position, velocity and force share a clock, paused or in the background.
  const elapsed = useMomentumTime(playing && moving, 2, `${u}:${a}:${fig.m}`, setEnded);
  const t = !moving ? 0 : still ? 1 : elapsed / 2;
  const motion = { s0: 0, u, a };
  const s = position(t, motion);
  const v = velocity(t, motion);
  const offset = (s * 55) % 40;
  const x = 84 + (shift ?? liftShiftX(fig));
  const marks = Array.from({ length: 8 }, (_, i) => 40 * i + offset).filter(y => y >= 7 && y <= 234);
  const N = normalInLift(fig.m, a);
  const W = weight(fig.m);
  const known = fig.reading === 'shown';
  const wShown = fig.forces.includes('W');
  const nShown = fig.forces.includes('N');
  const xDot = fig.candidates ? CX.equal : 214;
  const nTip = UPPER - (fig.unknownN ? 42 : N * WLEN / W);
  const wTip = UPPER + WLEN;
  const rider = fig.m !== 60 && fig.m !== 80;
  if (fig.comparisonSpeed !== undefined) return <LiftComparison speed={fig.comparisonSpeed} mass={fig.m} a={a} />;
  const scaleFocus = fig.scaleFocus && known && !moving;
  const crop = scaleFocus ? `translate(${170 - x * 1.18} -30) scale(1.18)` : undefined;
  return (
    <Group transform={crop}>
      {[-1, 1].map(side => (
        <Group key={side} transform={`translate(${x + 78 * side} 0)`}>
          <Path d="M0 5 V236" stroke={p.lineStrong} strokeWidth={3} />
          <Path d={marks.map(y => `M-4 ${y} h8`).join('')} stroke={p.label} strokeWidth={3} />
        </Group>
      ))}
      <Cabin x={x} rider={rider} momo={fig.m === 80} broken={a === -G} mood={liftMood(fig, a)} kg={known ? scaleKg(N) : undefined} />
      {scaleFocus && <Rect x={x - 57} y={185} width={114} height={36} rx={7}
        fill="none" stroke={violet.text} strokeWidth={2.1} testID="lift-scale-focus" />}
      {fig.nOnPerson && (
        <Group>
          <Vector x1={x} y1={184} x2={x} y2={153} color={p.force} />
          <Circle cx={x} cy={184} r={4} fill={p.force} />
        </Group>
      )}
      {fig.motion && !wShown && (
        <Group>
          <MotionArrow x={264} y={109} length={45 + 6 * Math.abs(v)} dir={(u || a) > 0 ? 'up' : 'down'} color={violet.text} />
          <Note x={264} y={175} ink={violet.text}>{fig.motion.text}</Note>
        </Group>
      )}
      {fig.motion && (
        <Note primary x={170} y={263} ink={violet.text}>{fig.candidates ? `Speed: ${fixed(Math.abs(u), 1)} → ${fixed(Math.abs(v), 1)} m/s` : `v = ${signed(v, 2)} m/s`}</Note>
      )}
      {fig.showAcc && (
        <Group>
          {a !== 0 && <AccChevrons x={279} y={124} dir={a > 0 ? 'up' : 'down'} color={violet.text} />}
          {!fig.motion && <Note primary x={170} y={263} ink={violet.text}>{`a = ${signed(a, 1)} m/s²`}</Note>}
        </Group>
      )}
      <DrawnFade clock={clock} from={0.05} to={0.48}>
        {fig.candidates && (
          <Group>
            <TapBoxes targets={liftTargets(fig)} tap={tap} />
            {CANDIDATE_IDS.map(id => (
              <Group key={id}>
                <Vector x1={CX[id]} y1={UPPER} x2={CX[id]} y2={UPPER - CHOICE[id] * WLEN} color={p.force} width={4.6} dashed />
                <Note primary x={CX[id] + 15} y={UPPER - 13} ink={p.forceText}>N</Note>
              </Group>
            ))}
          </Group>
        )}
        {wShown && (
          <Group>
            <Vector x1={xDot} y1={UPPER} x2={xDot} y2={wTip} color={p.force} />
            <Note primary x={fig.values ? 332 : xDot + 15} y={wTip + 9} anchor={fig.values ? 'end' : 'start'} ink={p.forceText}>{fig.values ? `W  ${fixed(W, 1)} N` : 'W'}</Note>
          </Group>
        )}
        {nShown && (
          <Group>
            <Vector x1={xDot} y1={UPPER} x2={xDot} y2={nTip} color={p.force} dashed={fig.unknownN} />
            <Note primary x={fig.values ? 332 : xDot + 15} y={nTip - 6} anchor={fig.values ? 'end' : 'start'} ink={p.forceText}>
              {fig.unknownN ? 'N ?' : fig.values ? `N  ${fixed(N, 1)} N` : 'N'}
            </Note>
          </Group>
        )}
        {(nShown || wShown) && <Circle cx={xDot} cy={UPPER} r={5} fill={p.draw} stroke={p.paper} strokeWidth={1.5} />}
      </DrawnFade>
    </Group>
  );
}
