// FIG: stress–strain graphs of a ductile wire (src/physics/materials), WPH11 points 29–30.
// view 'loop': the copper wire at a real scale (strain in 10⁻³, stress in MPa): the loading curve to the strain reached,
// and the load taken off along a line PARALLEL to the straight part (slope E), with brackets under the axis for the
// part that springs back and the permanent strain left, and their values written in.
// view 'sketch': the whole curve of a ductile metal, not to scale, with the points P E Y U B: a legend names them,
// or, as tap targets, they stay unnamed. view 'compare': three sketched curves A B C, tap targets.
import { useState } from 'react';
import { Platform } from 'react-native';
import { DUCTILE, materialPointIds, materialPointTargets, pointBadge, sketchFrame as SB, sketchGeometry, type MaterialPoint } from './material-points';
import { Circle, G as Group, Path } from 'react-native-svg';
import { fixed } from '@/physics/format';
import { COPPER, loadingStress } from '@/physics/materials';
import type { MaterialFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { STILL, useOnceTime, type DrawClock } from './anim';
import { copperReading, instrumentLabel } from './materials-readings';
import { MonoLabel } from './draw';
import type { TapProps, TapTarget } from './Sheet';
import { stage, TapBoxes } from './kit';

export const MATERIAL_VB = { w: 340, h: 230 };

const PEN = { axes: [0, 0.3], curves: [0.25, 0.8], labels: [0.7, 0.98] } as const;

export function materialParams(fig: MaterialFig): string {
  if (fig.view === 'loop') return `Copper: E\u00a0${fig.E / 1e9}\u00a0GPa`;
  if (fig.view === 'sketch') return 'a sketch, not to scale';
  return 'sketches, not to scale';
}

type Props = { fig: MaterialFig; live?: number; tap?: TapProps; playing?: boolean; clock?: DrawClock };

/** Whether the figure plays (the sheet shows its pause button): the loop, once the load comes off. */
export const materialPlays = (fig: MaterialFig, live?: number): boolean => fig.view === 'loop' && fig.play === true && fig.unload === true && live === undefined;

export function MaterialFigure({ fig, live, tap, playing = false, clock = STILL }: Props) {
  if (fig.view === 'loop') return <Loop key={materialPlays(fig, live) ? `clip-${fig.reach}` : 'plot'} fig={fig} live={live} playing={playing} clock={clock} />;
  return <Sketch fig={fig} tap={tap} clock={clock} />;
}


// ── view: 'loop' ──

const LB = { x1: 52, x2: 318, y1: 56, y2: 155, eMax: 6, sMax: 300 };
const lx = (e: number) => LB.x1 + (e / LB.eMax) * (LB.x2 - LB.x1); // e in 10⁻³
const ly = (mpa: number) => LB.y2 - (mpa / LB.sMax) * (LB.y2 - LB.y1);

/** Played: the load goes on (up the curve), then comes off (down the unloading line); the trail stays. */
const LOAD_S = 1.8;
const UNLOAD_S = 1.0;
const START_S = 0.4;

/** The first `share` (0…1) of a polyline, by length: the points up to there, and the last one is where the pen is. */
function partOf(pts: [number, number][], share: number): [number, number][] {
  const lens = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  let left = lens.reduce((a, b) => a + b, 0) * Math.max(0, Math.min(1, share));
  const out: [number, number][] = [pts[0]];
  for (let i = 0; i < lens.length; i++) {
    if (left >= lens[i]) {
      out.push(pts[i + 1]);
      left -= lens[i];
    } else {
      const k = lens[i] > 0 ? left / lens[i] : 0;
      out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]);
      break;
    }
  }
  return out;
}
const pathOf = (pts: [number, number][]) => 'M' + pts.map((q) => `${q[0]},${q[1]}`).join(' L');

function Loop({ fig, live, playing, clock }: { fig: MaterialFig; live?: number; playing: boolean; clock: DrawClock }) {
  const { palette: p, soft } = useTheme();
  const plays = materialPlays(fig, live);
  // A static reminder shows the settled intercept. On a playing sheet the
  // result stays put for reading until Replay; Pause freezes the actual point.
  const [still] = useState(!playing);
  const duration = START_S + LOAD_S + UNLOAD_S;
  const elapsed = useOnceTime(duration, plays && playing && !clock.on, !plays || still);
  const t = plays ? elapsed : duration;
  const loadShare = Math.min(1, Math.max(0, (t - START_S) / LOAD_S));
  const unloadShare = Math.min(1, Math.max(0, (t - START_S - LOAD_S) / UNLOAD_S));
  const { reach, stress: sReach, release } = copperReading(fig, live);
  const yieldE = COPPER.yieldStrain * 1e3;
  const sigmaAt = (e: number) => loadingStress(e * 1e-3, fig.E) / 1e6;
  const perm = release?.permanent ?? 0;
  const grid: string[] = [];
  for (let s = 100; s <= LB.sMax; s += 100) grid.push(`M${LB.x1},${ly(s)} H${LB.x2}`);
  for (let e = 1; e <= LB.eMax; e++) grid.push(`M${lx(e)},${LB.y1} V${LB.y2}`);
  // the loading curve: straight to the yield, then on to the strain reached
  const bend = Math.min(reach, yieldE);
  const loadPts: [number, number][] = [[lx(0), ly(0)], [lx(bend), ly(sigmaAt(bend))], ...(reach > yieldE ? [[lx(reach), ly(sReach)] as [number, number]] : [])];
  const loaded = partOf(loadPts, loadShare);
  const load = pathOf(loaded);
  const unloaded = partOf([[lx(reach), ly(sReach)], [lx(perm), ly(0)]], unloadShare);
  const pen = unloadShare > 0 ? unloaded[unloaded.length - 1] : loaded[loaded.length - 1]; // where the wire's state is now
  const done = t >= duration;
  const result = done ? release : undefined;
  const returnNote = reach === 0 ? 'No stretch' : perm === 0 ? 'Back on same line' : 'Unloading';
  const bracket = (e1: number, e2: number) => `M${lx(e1)},${LB.y2 + 31} v6 H${lx(e2)} v-6`;
  const format = (e: number) => e === 0 ? '0' : `${fixed(e, 1)} × 10⁻³`;
  const summary = [
    `Stress in MPa against strain in thousandths. At strain ${format(reach)}, stress reaches ${fixed(sReach, 1)} MPa.`,
    result && `${returnNote}. Permanent strain ${format(perm)}. Recovered strain ${format(result.recovered)}.`,
  ].filter(Boolean).join(' ');
  return (
    <Group {...instrumentLabel(Platform.OS, summary)}>
      {stage(
        clock,
        PEN.axes,
        <Group>
          <Path d={grid.join(' ')} stroke={p.paperLine} strokeWidth={stroke.hair} />
          <Path d={`M${LB.x1},${LB.y1 - 6} V${LB.y2} H${LB.x2 + 4}`} stroke={p.draw} strokeWidth={stroke.thin} fill="none" />
          {[100, 200, 300].map((s) => (
            <MonoLabel key={s} x={LB.x1 - 5} y={ly(s) + 3} text={`${s}`} color={p.label} size={14} anchor="end" />
          ))}
          {[0, 1, 2, 3, 4, 5, 6].map((e) => (
            <MonoLabel key={e} x={lx(e)} y={LB.y2 + 21} text={`${e}`} color={p.label} size={14} />
          ))}
          <MonoLabel x={8} y={LB.y1 - 20} text="σ / MPa" color={p.label} size={14} anchor="start" />
          <MonoLabel x={LB.x2} y={LB.y2 + 63} text="ε / 10⁻³" color={p.label} size={14} anchor="end" />
        </Group>,
      )}
      {stage(
        clock,
        PEN.curves,
        <Group>
          <Path d={load} stroke={soft.A.edge} strokeWidth={stroke.force} fill="none" strokeLinejoin="round" />
          {release && reach > 0 && (
            <Group>
              {unloadShare > 0 && <Path d={pathOf(unloaded)} stroke={soft.B.edge} strokeWidth={stroke.force} strokeDasharray="5 4" fill="none" />}
              {done && <Circle cx={lx(perm)} cy={ly(0)} r={4} fill={p.ink} />}
              {done && perm > 0 && <Path d={bracket(0, perm)} stroke={p.ink} strokeWidth={stroke.body} fill="none" />}
              {done && <Path d={bracket(perm, reach)} stroke={soft.B.edge} strokeWidth={stroke.body} fill="none" />}
            </Group>
          )}
          {(!plays || loadShare >= 1) && <Circle cx={lx(reach)} cy={ly(sReach)} r={4} fill={p.paper} stroke={p.ink} strokeWidth={stroke.body} />}
          {plays && !done && <Circle cx={pen[0]} cy={pen[1]} r={4.5} fill={p.ink} />}
        </Group>,
      )}
      {stage(
        clock,
        PEN.labels,
        <Group>
          {result && (
            <Group>
              <MonoLabel x={142} y={18} text="Permanent" color={p.label} size={14} />
              <MonoLabel x={142} y={41} text={format(perm)} color={p.ink} size={15} />
              <MonoLabel x={271} y={18} text="Recovered" color={p.label} size={14} />
              <MonoLabel x={271} y={41} text={format(result.recovered)} color={p.ink} size={15} />
              {reach > 0 && <Path d={`M11,${LB.y2 + 58} h29`} stroke={soft.B.edge} strokeWidth={stroke.force} strokeDasharray="5 4" />}
              <MonoLabel x={LB.x1} y={LB.y2 + 63} text={returnNote} color={p.label} size={14} anchor="start" />
            </Group>
          )}
        </Group>,
      )}
    </Group>
  );
}

// ── views: 'sketch' and 'compare' ──

type Pt = { x: number; y: number }; // 0…1 across and up the box

const COMPARE = {
  A: { path: [[0, 0], [0.18, 0.55], [0.3, 0.62], [0.62, 0.88], [0.72, 0.78]], badge: [12, -6] },
  B: { path: [[0, 0], [0.3, 0.8]], badge: [-12, -6] },
  C: { path: [[0, 0], [0.08, 0.14], [0.5, 0.3], [0.95, 0.4], [0.98, 0.34]], badge: [-2, -14] },
} as const;

function geometry(fig: MaterialFig) {
  return sketchGeometry(fig.view === 'sketch' && !fig.targets);
}

/** The letter badges' centres, by id. */
function badges(fig: MaterialFig): Record<string, Pt> {
  const { X, Y } = geometry(fig);
  const out: Record<string, Pt> = {};
  if (fig.view === 'sketch') {
    for (const id of materialPointIds) out[id] = pointBadge(id, X, Y, Boolean(fig.targets));
  } else if (fig.view === 'compare') {
    for (const id of ['A', 'B', 'C'] as const) {
      const c = COMPARE[id];
      const end = c.path[c.path.length - 1];
      out[id] = { x: X(end[0]) + c.badge[0], y: Y(end[1]) + c.badge[1] };
    }
  }
  return out;
}

export function materialTargets(fig: MaterialFig): TapTarget[] {
  if (fig.view === 'loop' || (fig.view === 'sketch' && !fig.targets)) return [];
  if (fig.view === 'sketch') {
    const {X,Y}=geometry(fig);
    return materialPointTargets(X,Y);
  }
  return Object.entries(badges(fig)).map(([id,c])=>({id,x:c.x-20,y:c.y-20,w:40,h:40,label:`curve ${id}`}));
}

const LEGEND: [string, string, string?][] = [
  ['P', 'limit of', 'proportionality'],
  ['E', 'elastic limit'],
  ['Y', 'yield point'],
  ['U', 'ultimate', 'tensile stress'],
  ['B', 'breaking', 'point'],
];

function Sketch({ fig, tap, clock }: { fig: MaterialFig; tap?: TapProps; clock: DrawClock }) {
  const { palette: p, soft } = useTheme();
  const sketch = fig.view === 'sketch';
  const description = fig.targets
    ? 'Sketch of stress against strain. Select a labelled point.'
    : 'Sketch of stress against strain. ' + LEGEND.map(([id, a, b]) => [id, a, b].filter(Boolean).join(' ')).join('. ');
  const { x2, X, Y } = geometry(fig);
  const c = badges(fig);
  const d = DUCTILE;
  const pt = (q: Pt) => `${X(q.x)},${Y(q.y)}`;
  const ductile =
    `M${X(0)},${Y(0)} L${pt(d.P)} Q${X(0.235)},${Y(0.5)} ${pt(d.E)} Q${X(0.29)},${Y(0.545)} ${pt(d.Y)} Q${X(0.335)},${Y(0.52)} ${pt(d.D)} ` +
    `L${pt(d.F)} C${X(0.58)},${Y(0.55)} ${X(0.62)},${Y(0.84)} ${pt(d.U)} Q${X(0.88)},${Y(0.84)} ${pt(d.B)}`;
  const poly = (pts: readonly (readonly [number, number])[]) => 'M' + pts.map(([u, v]) => `${X(u)},${Y(v)}`).join(' L');
  const cross = (u: number, v: number) => `M${X(u) - 4},${Y(v) - 4} l8,8 m0,-8 l-8,8`;
  return (
    <Group {...(sketch ? instrumentLabel(Platform.OS, description) : {})}>
      {stage(
        clock,
        PEN.axes,
        <Group>
          <Path d={`M${SB.x1},${SB.y1 - 8} V${SB.y2} H${x2 + 4}`} stroke={p.draw} strokeWidth={stroke.thin} fill="none" />
          <MonoLabel x={SB.x1 + 6} y={sketch ? 18 : SB.y1 - 8} text="stress" color={p.label} size={sketch ? 14 : 8} anchor="start" />
          <MonoLabel x={x2} y={SB.y2 + (sketch ? 22 : 14)} text="strain" color={p.label} size={sketch ? 14 : 8} anchor="end" />
        </Group>,
      )}
      {tap && fig.view !== 'sketch' && <TapBoxes targets={materialTargets(fig)} tap={tap} />}
      {stage(
        clock,
        PEN.curves,
        fig.view === 'sketch' ? (
          <Group>
            <Path d={ductile} stroke={soft.A.edge} strokeWidth={stroke.force} fill="none" strokeLinejoin="round" />
            {(['P', 'E', 'Y', 'U'] as const).map((id) => (
              <Circle key={id} cx={X(d[id].x)} cy={Y(d[id].y)} r={2.6} fill={p.ink} />
            ))}
            <Path d={cross(d.B.x, d.B.y)} stroke={p.ink} strokeWidth={stroke.body} />
          </Group>
        ) : (
          <Group>
            {(['A', 'B', 'C'] as const).map((id) => {
              const cv = COMPARE[id];
              const end = cv.path[cv.path.length - 1];
              return (
                <Group key={id}>
                  <Path d={poly(cv.path)} stroke={soft.A.edge} strokeWidth={stroke.force} fill="none" strokeLinejoin="round" />
                  <Path d={cross(end[0], end[1])} stroke={p.ink} strokeWidth={stroke.body} />
                </Group>
              );
            })}
          </Group>
        ),
      )}
      {stage(
        clock,
        PEN.labels,
        <Group>
          {Object.entries(c).map(([id, q]) => {
            const picking = fig.view === 'sketch' && fig.targets;
            const source = sketch ? d[id as MaterialPoint] : undefined;
            const marked = tap?.marks?.[id];
            const selected = tap?.selected === id;
            const fill = !picking ? p.paper : marked === 'right' ? p.okBg : marked === 'wrong' ? p.badBg : selected ? p.selectBg : p.paper;
            const edge = !picking ? p.ink : marked === 'right' ? p.ok : marked === 'wrong' ? p.bad : selected ? p.select : p.ink;
            return <Group key={id}>
              {source && <Path d={`M${q.x},${q.y} L${X(source.x)},${Y(source.y)}`} stroke={p.label} strokeWidth={stroke.thin} fill="none" />}
              {picking && (selected || marked) && <Circle cx={q.x} cy={q.y} r={16} stroke={edge} strokeWidth={2} fill="none" />}
              <Circle cx={q.x} cy={q.y} r={picking ? 12 : sketch ? 10 : 8} fill={fill} stroke={edge} strokeWidth={picking ? 1.8 : stroke.thin} />
              <MonoLabel x={q.x} y={q.y + (sketch ? 5 : 3.3)} text={id} color={p.ink} size={sketch ? 14 : 9.5} />
            </Group>;
          })}
          {fig.view === 'sketch' && !fig.targets && (
            <Group>
              {LEGEND.map(([id, a, b], i) => {
                const y = [29, 82, 112, 142, 194][i];
                return (
                  <Group key={id}>
                    <Circle cx={214} cy={y - 5} r={10} fill={p.paper} stroke={p.ink} strokeWidth={stroke.thin} />
                    <MonoLabel x={214} y={y} text={id} color={p.ink} size={14} />
                    <MonoLabel x={230} y={y} text={a} color={p.label} size={14} anchor="start" />
                    {b && <MonoLabel x={id === 'B' ? 230 : 205} y={y + 24} text={b} color={p.label} size={14} anchor="start" />}
                  </Group>
                );
              })}
            </Group>
          )}
        </Group>,
      )}
    </Group>
  );
}
