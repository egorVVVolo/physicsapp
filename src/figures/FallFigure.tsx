import { useMemo } from 'react';
import { Circle, G as Group, Path } from 'react-native-svg';
import { dragConstantFor, fallFromRest, skydiveSamples, terminalVelocity, type Skydive } from '@/physics/drag';
import { G } from '@/physics/kinematics';
import { weight } from '@/physics/dynamics';
import { fixed, signed } from '@/physics/format';
import type { FallFig } from '@/content/types';
import { MomentumDrawing, useMomentumTime } from './MomentumDrawing';
import { CakeCase, Canopy, Diver } from './forces/AirRig';
import { Note, Vector, useRig, type Clip } from './forces/Studio';
import { VelocityTrace } from './FallVtGraph';

export const AIR_FALL_VB = { w: 340, h: 230 };
const STEP = 0.05;

function skydiveOf(fig: FallFig): Skydive {
  const chute = 'skydiver' in fig.body ? fig.body.skydiver.chute : undefined;
  return chute ? { vt1: fig.vt, vt2: chute.vt, open: chute.open, inflate: chute.inflate } : { vt1: fig.vt, vt2: fig.vt, open: Infinity, inflate: 1 };
}

export function laneTerminal(fig: FallFig, count: number) {
  return terminalVelocity(count, dragConstantFor(1, fig.vt));
}

type Sample = { t: number; v: number; s: number; dOverW: number };
function sample(table: Sample[], t: number): Sample {
  const i = Math.max(0, Math.min(table.length - 2, Math.floor(t / STEP)));
  const a = table[i], b = table[i + 1] ?? a;
  const f = Math.max(0, Math.min(1, (t - a.t) / STEP));
  return { t, v: a.v + (b.v - a.v) * f, s: a.s + (b.s - a.s) * f, dOverW: a.dOverW + (b.dOverW - a.dOverW) * f };
}

export function fallParams(fig: FallFig, t?: number): string {
  if ('skydiver' in fig.body) {
    if (t !== undefined) return ''; // The live prompt supplies the sign convention.
    const m = fig.body.skydiver.m;
    return `${m} kg · W = ${fixed(weight(m), 1)} N`;
  }
  return fig.body.cases.length > 1 ? 'Same shape · same air' : 'Paper case in still air';
}

export const fallPlays = (fig: FallFig) => fig.play === true;

function Forces({ x, y, ratio, length, ask }: { x: number; y: number; ratio: number; length: number; ask?: boolean }) {
  const { p } = useRig();
  const top = y - (ask ? 31 : ratio * length);
  return (
    <Group>
      {ratio > 0 && (
        <Group>
          <Vector x1={x} y1={y} x2={x} y2={top} color={p.force} dashed={ask} />
          <Note x={x + 11} y={Math.min(top + 7, y - 10)} size={19} anchor="start" ink={p.forceText}>{ask ? 'D ?' : 'D'}</Note>
        </Group>
      )}
      <Vector x1={x} y1={y} x2={x} y2={y + length} color={p.force} />
      <Note x={x + 11} y={y + length + 4} size={19} anchor="start" ink={p.forceText}>W</Note>
      <Circle cx={x} cy={y} r={5} fill={p.draw} stroke={p.paper} strokeWidth={1.6} />
    </Group>
  );
}

// In the frame following the object, the guide markings move UP as it falls.
// Displacement comes from the same clock as the force arrows and the graph.
function Guides({ x, half, displacement }: { x: number; half: number; displacement: number }) {
  const { p } = useRig();
  const ticks = Array.from({ length: 10 }, (_, i) => 24 + 20 * i - displacement % 20).filter(y => y >= 35 && y < 184);
  return (
    <Group>
      {[-1, 1].map(side => (
        <Group key={side} transform={`translate(${x + side * half} 0)`}>
          <Path d="M0 31 V188" stroke={p.paperLine} strokeWidth={2} />
          <Path d={ticks.map(y => `M0 ${y} h${-side * 6}`).join('')} stroke={p.label} strokeWidth={1.5} />
        </Group>
      ))}
    </Group>
  );
}

export function FallFigure({ fig, live, playing, still, setEnded }: Clip & { fig: FallFig; live?: number }) {
  const { p, violet } = useRig();
  const sky = 'skydiver' in fig.body;
  const table = useMemo(() => sky ? skydiveSamples(skydiveOf(fig), fig.tEnd, STEP) : [], [sky, fig]);
  const active = fallPlays(fig) && live === undefined;
  // Let the first short drop breathe enough to see the drag arrow grow.
  const speedup = sky ? fig.tEnd <= 5 ? 2 : 5 : 0.5;
  const elapsed = useMomentumTime(active && playing, fig.tEnd / speedup, `${sky}:${fig.tEnd}:${active}`, setEnded);
  const at = fig.at === 'end' ? fig.tEnd : fig.at ?? 0;
  const t = live ?? (active && !still ? Math.min(fig.tEnd, elapsed * speedup) : at);
  if ('cases' in fig.body) {
    const lanes = fig.body.cases;
    const many = lanes.length > 1;
    return (
      <Group>
        {lanes.map((count, i) => {
          const vt = laneTerminal(fig, count);
          const { v, s } = fallFromRest(t, vt);
          const x = many ? (i ? 254 : 86) : 113;
          const hidden = fig.speeds !== 'shown' && i === lanes.length - 1;
          return (
            <Group key={count}>
              <Guides x={x} half={73} displacement={hidden ? 0 : s * 56} />
              <Note primary x={x} y={29} ink={p.label}>{count === 1 ? '1 case' : `${count} nested`}</Note>
              <Group transform={`translate(${x} 117)`}><CakeCase count={count} /></Group>
              {fig.speeds && <Note primary x={x} y={217} ink={violet.text}>{hidden ? '? m/s' : `${fixed(v, 2)} m/s`}</Note>}
              {fig.forces && !many && <Forces x={252} y={114} length={70} ratio={v * v / (vt * vt)} ask={!!fig.askD} />}
            </Group>
          );
        })}
      </Group>
    );
  }
  const chute = fig.body.skydiver.chute;
  const deployed = chute ? Math.max(0, Math.min(1, (t - chute.open) / chute.inflate)) : 0;
  const side = !!fig.graph;
  const st = sample(table, t);
  const x = side ? fig.forces ? 53 : 65 : fig.forces ? 104 : 170;
  const y = chute ? 141 : live !== undefined && side ? 101 : 114;
  const size = side ? 0.91 : 1.6;
  // Give the opening its own scale, with a second of the earlier plateau.
  // Points still stop at the current time, including on the way back.
  const windowStart = live === undefined ? undefined : chute ? chute.open - 1 : 0;
  // One sample in five plus the current point gives the same resolution as the
  // candidate graphs. In particular no future samples appear under the slider.
  const points = table.filter((r, i) => i % 5 === 0 && r.t >= (windowStart ?? 0) && r.t < t).concat(st);
  const artwork = (
    <Group>
      {!side && <Guides x={x} half={91} displacement={st.s * 0.62} />}
      {deployed > 0 && (
        <Canopy x={x} y={64} length={y - 64 - 17 * size} width={(side ? 96 : 166) * (0.32 + 0.68 * deployed)} />
      )}
      <Diver x={x} y={y} scale={size} suspension={deployed} />
      {fig.forces && <Forces x={side ? 108 : 246} y={y} length={chute ? 21 : side ? 56 : 68} ratio={st.dOverW} ask={!!fig.askD} />}
      {fig.graph && <VelocityTrace side points={points} vMax={Math.ceil(fig.vt * 1.15 / 10) * 10} tEnd={fig.tEnd} change={chute} windowStart={windowStart} />}
      {live !== undefined && side
        ? <Group>
            <Note primary x={9} y={194} anchor="start" ink={violet.text}>{`v ${signed(st.v, 1)} m/s`}</Note>
            <Note primary x={9} y={222} anchor="start">{`a ${signed(G * (1 - st.dOverW), 2)} m/s²`}</Note>
          </Group>
        : <Note primary x={side && x < 67 ? 67 : x} y={219} ink={violet.text}>
            {fig.speeds === 'shown' ? `${fixed(st.v, 1)} m/s ↓` : `${fixed(t, 1)} s`}
          </Note>}
    </Group>
  );
  if (live === undefined) return artwork;
  const description = `Down positive. At ${t} seconds, velocity ${fixed(st.v, 1)} metres per second, acceleration ${fixed(G * (1 - st.dOverW), 2)} metres per second squared. Drag is ${fixed(st.dOverW, 2)} times the weight.`;
  return <MomentumDrawing description={description}>{artwork}</MomentumDrawing>;
}
