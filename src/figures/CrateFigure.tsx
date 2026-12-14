import { memo } from 'react';
import { Circle, G, Path, Rect } from 'react-native-svg';
import type { CrateFig, CrateForce } from '@/content/types';
import { fixed, signed } from '@/physics/format';
import { STILL } from './anim';
import { DrawnFade, ForceArrow } from './draw';
import { useMomentumTime } from './MomentumDrawing';
import { Cargo, Cord, Note, Rail, useRig, type Clip } from './forces/Studio';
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
      : `Floor load: ${fixed(f.N, 0)} N`;
  }
  const m = `${fig.m} kg`;
  if (fig.friction !== undefined) return `${m}, pull ${fig.force} N, friction ${fig.friction} N`;
  if (fig.by === 'none') return `${m}, released at 3 m/s`;
  const pulling = fig.by === 'rope';
  return `${m}, ${pulling ? 'pull' : 'push'} ${fig.force} N at ${fig.angle}° ${pulling ? 'up' : 'down'}`;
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

function FreeBody({ fig, live }: { fig: CrateFig; live?: number }) {
  const { p } = useRig();
  const forces = crateForces(fig, live);
  const two = fig.forces.length === 2;
  const x = 239, y = 114;
  const scale = two ? 0.48 : 0.207;
  const pole = fig.by === 'pole';
  const ask = (k: CrateForce) => fig.ask?.some(item => item.force === k);
  const mark = (k: CrateForce) => `${k}${ask(k) ? ' ?' : fig.values ? `  ${fixed(forces[k], 0)} N` : ''}`;
  const horizontal = fig.friction !== undefined;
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
          <ForceArrow x1={x} y1={y} x2={tx} y2={ty} color={p.force} />
          <Note x={horizontal ? 286 : 264} y={ty + (pole ? 21 : -10)} anchor={horizontal ? 'middle' : 'start'} ink={p.forceText}>{mark('T')}</Note>
        </G>
      )}
      {has('F') && (
        <G>
          <ForceArrow x1={x} y1={y} x2={fx} y2={y} color={p.force} dashed={ask('F')} />
          <Note x={233} y={y + 22} anchor="end" ink={p.forceText}>{mark('F')}</Note>
        </G>
      )}
      {has('N') && (
        <G>
          <ForceArrow x1={x} y1={y} x2={x} y2={top} color={p.force} dashed={ask('N')} />
          <Note x={250} y={top + 7} anchor="start" ink={p.forceText}>{mark('N')}</Note>
        </G>
      )}
      {has('W') && (
        <G>
          <ForceArrow x1={x} y1={y} x2={x} y2={bottom} color={p.force} />
          <Note x={250} y={bottom} anchor="start" ink={p.forceText}>{mark('W')}</Note>
        </G>
      )}
      <Circle cx={x} cy={y} r={5} fill={p.draw} stroke={p.paper} strokeWidth={1.5} />
    </G>
  );
}

function LoadMeter({ load, limit }: { load: number; limit: number }) {
  const { p } = useRig();
  const x = 14, width = 142, limitX = x + width * 0.74;
  const readingX = Math.min(x + width, x + width * load / limit * 0.74);
  const pass = load <= limit;
  const ink = pass ? p.okText : p.badText;
  return <G>
    <Path d={`M${x} 187H${x + width}`} stroke={p.paperLine} strokeWidth={7} strokeLinecap="round" />
    <Path d={`M${x} 187H${readingX}`} stroke={ink} strokeWidth={5} strokeLinecap="round" />
    <Path d={`M${limitX} 178V197`} stroke={p.draw} strokeWidth={2} />
    <Note x={85} y={218} size={15} ink={ink}>{pass ? 'Within limit' : 'Over limit'}</Note>
  </G>;
}

type Props = Clip & { fig: CrateFig; live?: number; prev?: CrateFig };

export function CrateFigure({ fig, live, playing, still, setEnded, clock = STILL }: Props) {
  const { p, violet } = useRig();
  const run = crateRun(fig, live);
  const moving = cratePlays(fig);
  const time = useMomentumTime(moving && playing, 2.4, `${fig.by}:${run.f.T}:${moving}`, setEnded);
  const t = !moving ? 0 : still ? run.end : run.end * time / 2.4;
  const diagram = fig.forces.length > 0 && !fig.fbdAfterCheck;
  const pole = fig.by === 'pole';
  const released = fig.by === 'none';
  const angle = fig.slider === 'force' ? 0 : (live ?? fig.angle);
  const scale = diagram ? 0.94 : 1.48;
  const x = diagram ? (pole ? 124 : released ? 85 : 53) : released ? 170 : 96;
  const w = diagram ? 158 : 310;
  const y = 162 - 32 * scale;
  const length = diagram ? fig.friction === undefined ? 54 : 39 : 119;
  const strobe = moving && fig.friction !== undefined;
  const marks = Array.from({ length: 6 }, (_, i) => i * run.end / 5).filter(s => s <= t);
  return (
    <G>
      <Rail x={10} y={162} w={w} offset={run.s(t) * 55} />
      <Cargo x={x} y={y} scale={scale} />
      {!released && <Handle x={x + (pole ? -44 : 44) * scale} y={y} length={length} angle={angle} pole={pole} split={!!fig.split} />}
      {!released && angle > 0 && (
        <Note x={pole ? x - 65 : x + 72 * scale} y={y + 22}>{angle}°</Note>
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
          <Note x={10 + w / 2} y={diagram ? 38 : 28} ink={violet.text} size={18}>{`${fixed(run.v(t), 2)} m/s →`}</Note>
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
        <Note x={88} y={46} size={17} ink={violet.text}>
          {fig.accel === 'shown' ? `a = ${signed(run.f.a, 2)} m/s²` : 'a = ?'}
        </Note>
      )}
      {fig.floorLimit !== undefined && <LoadMeter load={run.f.N} limit={fig.floorLimit} />}
      {diagram && <DrawnFade clock={clock} from={0.05} to={0.5}><FreeBody fig={fig} live={live} /></DrawnFade>}
    </G>
  );
}
