import { memo } from 'react';
import { Circle, G, Path, Rect } from 'react-native-svg';
import type { CrateFig, CrateForce } from '@/content/types';
import { fixed, signed } from '@/physics/format';
import { STILL, useTween } from './anim';
import { DrawnFade } from './draw';
import { MomentumDrawing, useMomentumTime } from './MomentumDrawing';
import { Cargo, Cord, Note, Vector, Rail, useRig, type Clip } from './forces/Studio';
import { crateForces, crateRun } from './forces/rig';

export { crateForces };
export const CRATE_VB = { w: 340, h: 230 };
export const cratePlays = (fig: CrateFig) => fig.play === true;
export const cratePlaysLive = (fig: CrateFig) => cratePlays(fig) && fig.slider === 'force';
const RAD = Math.PI / 180;

export function crateParams(fig: CrateFig, live?: number): string {
  if (live !== undefined) {
    const f = crateForces(fig, live);
    if (fig.slider === 'force') return `ΣF ${signed(f.sum, 0)} N · a ${signed(f.a, 2)} m/s²`;
    return fig.floorLimit === undefined
      ? `N ${fixed(f.N, 0)} N · forward ${fixed(f.forward, 1)} N`
      : ''; // The floor gauge and projection already show both readings.
  }
  const m = `${fig.m} kg`;
  if (fig.values && !fig.fbdAfterCheck && fig.forces.includes('T')) return `${m} crate`;
  if (fig.friction !== undefined) return `${m}, pull ${fig.force} N, friction ${fig.friction} N`;
  if (fig.by === 'none') return `${m}, released at 3 m/s`;
  return `${m} crate · ${fig.force} N ${fig.by === 'rope' ? 'pull' : 'push'}`;
}

/** Grip rotates with the line of action; the two dashed legs are projections
 * of T, never two extra blue arrows. For a push, the handle is behind the box. */
const Handle = memo(function Handle({ x, y, angle, length, pole, split }: {
  x: number; y: number; angle: number; length: number; pole: boolean; split: boolean;
}) {
  const { p, m, gold, light, black, aqua, sea } = useRig();
  const dx = length * Math.cos(angle * RAD);
  const dy = length * Math.sin(angle * RAD);
  return (
    <G transform={`translate(${x} ${y}) scale(${pole ? -1 : 1} 1)`}>
      {angle > 0 && (
        <G>
          <Path d={`M0 0 H${dx}${split ? ` V${-dy}` : ''}`} stroke={p.muted} strokeWidth={1.6} strokeDasharray="4 3" fill="none" />
          {split && <Path d={`M${dx - 7} 0 v-7 h7`} stroke={p.muted} strokeWidth={1.4} fill="none" />}
          <Path d={`M26 0 A26 26 0 0 0 ${26 * Math.cos(angle * RAD)} ${-26 * Math.sin(angle * RAD)}`} stroke={p.draw} strokeWidth={1.8} fill="none" />
        </G>
      )}
      <G transform={`rotate(${-angle})`}>
        {pole ? <Rect x={0} y={-3} width={length} height={6} rx={2} fill={m.metal} stroke={p.draw} strokeWidth={1.6} />
          : <Cord d={`M0 0 H${length + 5}`} />}
        <G transform={`translate(${length} 0)`}>
          <Path d="M1 -8 L24 -8 L24 8 L1 8Z" fill={aqua} />
          <Rect x={6} y={-11} width={6} height={22} rx={2} fill={sea} />
          <Path d="M8 -8 L-4 -13 Q-10 -14 -9 -6 L-9 4 Q-9 10 -4 10 L7 8Z" fill={gold} stroke={black} strokeWidth={1.5} />
          <Path d="M-8 -3 H-3 M-8 2 H-3 M-8 6 H-3" stroke={black} strokeWidth={1.3} />
          <Path d="M6 -3 L-1 -8 Q-6 -9 -5 -5 L-1 0Z" fill={light} />
        </G>
      </G>
    </G>
  );
});

function FreeBody({ fig, live, trace }: { fig: CrateFig; live?: number; trace?: number }) {
  const { p } = useRig();
  const forces = crateForces(fig, live);
  const two = fig.forces.length === 2;
  const x = 225, y = 117;
  // In the first observation T has the diagram to itself. Draw along
  // the rope before the letter lands at the tip. Keep the shared scale
  // wherever the learner needs to compare multiple force magnitudes.
  const isolated = trace !== undefined && forces.T > 0 && fig.forces.length === 1 && fig.forces[0] === 'T';
  const scale = isolated ? 92 * trace / forces.T : two ? 0.48 : 0.222;
  const pole = fig.by === 'pole';
  const ask = (k: CrateForce) => fig.ask?.some(item => item.force === k);
  const mark = (k: CrateForce) => `${k}${ask(k) ? ' ?' : fig.values ? `  ${fixed(forces[k], 0)} N` : ''}`;
  const tx = x + scale * forces.forward;
  const ty = y + (pole ? 1 : -1) * scale * forces.up;
  const top = y - (ask('N') ? 62 : forces.N * scale);
  const bottom = y + forces.W * scale;
  const fx = x - (ask('F') ? 32 : forces.F * scale);
  const has = (k: CrateForce) => fig.forces.includes(k);
  return (
    <G>
      {has('T') && (
        <G>
          <Vector x1={x} y1={y} x2={tx} y2={ty} color={p.force} />
          {isolated
            ? <G opacity={Math.max(0, (trace - .75) * 4)}>
                <Note primary x={tx + 14} y={ty + 4} size={26} ink={p.forceText}>T</Note>
              </G>
            : <Note primary x={333} y={pole ? ty + 26 : forces.up > 0 ? y + 11 : y - 12} anchor="end" ink={p.forceText}>{mark('T')}</Note>}
        </G>
      )}
      {has('F') && (
        <G>
          <Vector x1={x} y1={y} x2={fx} y2={y} color={p.force} dashed={ask('F')} />
          <Note primary x={218} y={fig.friction !== undefined ? y - 12 : y + 30}
            size={fig.split ? 20 : undefined} anchor="end" ink={p.forceText}>{mark('F')}</Note>
        </G>
      )}
      {has('N') && (
        <G>
          <Vector x1={x} y1={y} x2={x} y2={top} color={p.force} dashed={ask('N')} />
          <Note primary x={239} y={Math.max(23, top + 8)} anchor="start" ink={p.forceText}>{mark('N')}</Note>
        </G>
      )}
      {has('W') && (
        <G>
          <Vector x1={x} y1={y} x2={x} y2={bottom} color={p.force} />
          <Note primary x={239} y={bottom + 4} anchor="start" ink={p.forceText}>{mark('W')}</Note>
        </G>
      )}
      <Circle cx={x} cy={y} r={5} fill={p.draw} stroke={p.paper} strokeWidth={1.5} />
    </G>
  );
}

/** Only this trial measures a load limit. Keep the rope at one length so a
 * steeper angle visibly shortens its forward projection on the same scale. */
function RopeTrial({ forces, angle, limit }: { forces: ReturnType<typeof crateForces>; angle: number; limit: number }) {
  const { p } = useRig();
  const load = forces.N;
  const x = 18, width = 304, limitX = x + width * 0.74;
  const readingX = Math.min(x + width, x + width * load / limit * 0.74);
  const pass = load <= limit;
  const ink = pass ? p.okText : p.badText;
  const forward = fixed(forces.forward, 0), floor = fixed(load, 0);
  const projection = 134 + 110 * forces.forward / forces.T;
  const status = pass ? 'Within limit' : 'Over limit';
  return <MomentumDrawing description={`Rope at ${angle} degrees. Forward pull ${forward} newtons. Floor load ${floor} newtons. ${status}.`}>
    <Rail x={11} y={166} w={318} />
    <Cargo x={79} y={126} scale={1.25} />
    <Handle x={134} y={126} angle={angle} length={110} pole={false} split />
    <Path d={`M134 126 H${projection}`} stroke={p.force} strokeWidth={4} strokeLinecap="round" />
    <Circle cx={projection} cy={126} r={4.5} fill={p.force} />
    <Note primary x={144} y={155} anchor="start" ink={p.forceText}>{`Forward ${forward} N`}</Note>
    <Path d={`M${x} 190H${x + width}`} stroke={p.paperLine} strokeWidth={7} strokeLinecap="round" />
    <Path d={`M${x} 190H${readingX}`} stroke={ink} strokeWidth={5} strokeLinecap="round" />
    <Path d={`M${limitX} 181V199`} stroke={p.draw} strokeWidth={2.5} />
    <Note primary x={14} y={222} anchor="start">{`Floor ${floor} N`}</Note>
    <Note primary x={326} y={222} anchor="end" ink={ink}>{status}</Note>
  </MomentumDrawing>;
}

/** Match the pull to friction. The crate and its dots use one physical
 * origin and one distance scale for both runs; the rail stays still. */
function PullTrial({ run, t }: { run: ReturnType<typeof crateRun>; t: number }) {
  const { p, violet } = useRig();
  const { f } = run;
  const at = (time: number) => 62 + run.s(time) * 85;
  const x = at(t);
  const marks = Array.from({ length: 6 }, (_, i) => i * run.end / 5).filter(s => s <= t);
  const description = `The crate starts at ${run.u} metres per second. ${f.F} newtons left, ${f.T} right. ` +
    `Its dots every 0.15 seconds ${f.a === 0 ? 'are equally spaced' : 'get farther apart'}.`;
  return <MomentumDrawing description={description}>
    <Vector x1={145} y1={43} x2={145 - f.F} y2={43} color={p.force} />
    <Vector x1={145} y1={43} x2={145 + f.T} y2={43} color={p.force} />
    <Circle cx={145} cy={43} r={5} fill={p.draw} />
    <Note primary x={145 - f.F / 2} y={27} ink={p.forceText}>{`${f.F} N`}</Note>
    <Note primary x={145 + f.T / 2} y={27} ink={p.forceText}>{`${f.T} N`}</Note>
    <Rail x={10} y={163} w={320} />
    <Cargo x={x} y={123} scale={1.25} />
    <Handle x={x + 55} y={123} angle={0} length={32} pole={false} split={false} />
    <Note primary x={326} y={76} anchor="end" ink={violet.text}>{`${fixed(run.v(t), 2)} m/s →`}</Note>
    <Path d="M56 189 H228" stroke={p.paperLine} strokeWidth={2} />
    {marks.map(s => <Circle key={s} cx={at(s)} cy={189} r={4.5} fill={violet.text} />)}
    <Note x={142} y={220} size={19} ink={p.label}>Every 0.15 s</Note>
  </MomentumDrawing>;
}

type Props = Clip & { fig: CrateFig; live?: number; opening?: boolean; prev?: CrateFig };

export function CrateFigure({ fig, live, opening, playing, still, setEnded, clock = STILL }: Props) {
  const { p, violet } = useRig();
  const run = crateRun(fig, live);
  const focus = useTween(opening && fig.forces.length ? 1 : 0, undefined, 380);
  const moving = cratePlays(fig);
  const time = useMomentumTime(moving && playing, 2.4, `${fig.by}:${run.f.T}:${moving}`, setEnded);
  const t = !moving ? 0 : still ? run.end : run.end * time / 2.4;
  if (live !== undefined && fig.floorLimit !== undefined) return <RopeTrial forces={run.f} angle={live} limit={fig.floorLimit} />;
  if (live !== undefined && cratePlaysLive(fig)) return <PullTrial run={run} t={t} />;
  const diagram = fig.forces.length > 0 && !fig.fbdAfterCheck;
  const pole = fig.by === 'pole';
  const released = fig.by === 'none';
  const angle = fig.slider === 'force' ? 0 : (live ?? fig.angle);
  // The wheel line stays fixed while the crate moves aside for its free-body diagram.
  const blend = opening ? focus : diagram ? 1 : 0;
  const scale = 1.58 - .53 * blend;
  const x = opening ? 96 - 36 * blend : diagram ? (pole ? 124 : released ? 87 : 60) : released ? 170 : 96;
  const w = 310 - 152 * blend;
  const y = 162 - 32 * scale;
  const length = 117 - (fig.friction === undefined ? 69 : 83) * blend;
  const strobe = moving && fig.friction !== undefined;
  const marks = Array.from({ length: 6 }, (_, i) => i * run.end / 5).filter(s => s <= t);
  return (
    <G>
      <Rail x={10} y={162} w={w} offset={run.s(t) * 55} />
      <Cargo x={x} y={y} scale={scale} />
      {!released && <Handle x={x + (pole ? -44 : 44) * scale} y={y} length={length} angle={angle} pole={pole} split={!!fig.split} />}
      {!released && angle > 0 && (
        <Note x={pole ? x - 65 : x + 63 * scale} y={y + 30} size={18}>{angle}°</Note>
      )}
      {fig.split && (
        <G>
          <Note x={88} y={32} size={15} ink={p.muted}>up: T sin θ</Note>
          <Path d="M130 38 L153 62 V105" fill="none" stroke={p.label} strokeWidth={1.4} />
          <Note x={88} y={203} size={15} ink={p.muted}>forward: T cos θ</Note>
        </G>
      )}
      {moving && (
        <G>
          <Note primary x={10 + w / 2} y={33} ink={violet.text}>{`${fixed(run.v(t), 2)} m/s →`}</Note>
          {strobe && (
            <G>
              <Path d={`M10 192 h${w}`} stroke={p.paperLine} strokeWidth={2} />
              {marks.map(s => <Circle key={s} cx={14 + run.s(s) * (w - 8) / 3} cy={192} r={3.3} fill={violet.text} />)}
              <Note x={10 + w / 2} y={218} size={15} ink={p.label}>Every 0.15 s</Note>
            </G>
          )}
        </G>
      )}
      {!moving && fig.accel && (
        <Note primary x={88} y={39} ink={violet.text}>
          {fig.accel === 'shown' ? `a = ${signed(run.f.a, 2)} m/s²` : 'a = ?'}
        </Note>
      )}
      {diagram && <G opacity={Math.max(0, (blend - .5) * 2)}>
        <DrawnFade clock={clock} from={0.05} to={0.5}><FreeBody fig={fig} live={live} trace={opening ? Math.max(0, (blend - .5) * 2) : undefined} /></DrawnFade>
      </G>}
    </G>
  );
}
