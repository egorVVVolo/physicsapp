// FIG: stress–strain graphs of a ductile wire (src/physics/materials), WPH11 points 29–30.
// view 'loop': the copper wire at a real scale (strain in 10⁻³, stress in MPa): the loading curve to the strain reached,
// and the load taken off along a line PARALLEL to the straight part (slope E), with brackets under the axis for the
// part that springs back and the permanent strain left, and their values written in.
// view 'sketch': the whole curve of a ductile metal, not to scale, with the points P E Y U B: a legend names them,
// or, as tap targets, they stay unnamed. view 'compare': three sketched curves A B C, tap targets.
import { cycleSamples } from '@/physics/material-trials';
import { releaseTrial } from '@/physics/material-depth';
import { useBenchTime, type BenchClip } from './useBenchTime';
import { Bracket, LabText, useBench } from './MaterialsBench';
import { Platform } from 'react-native';
import { DUCTILE, materialPointIds, materialPointTargets, pointBadge, sketchFrame as SB, sketchGeometry, type MaterialPoint } from './material-points';
import { Circle, G as Group, Path, Rect } from 'react-native-svg';
import { fixed } from '@/physics/format';
import { COPPER, loadingStress } from '@/physics/materials';
import type { MaterialFig } from '@/content/types';
import { stroke } from '@/theme/tokens';
import { STILL, phaseOf, useOnceTime, type DrawClock } from './anim';
import { copperReading, instrumentLabel } from './materials-readings';
import type { TapProps, TapTarget } from './Sheet';
import { stage, TapBoxes } from './kit';

export const MATERIAL_VB = { w: 340, h: 230 };

const PEN = { axes: [0, 0.3], curves: [0.25, 0.8], labels: [0.7, 0.98] } as const;

export function materialParams(fig: MaterialFig): string {
  if (fig.view === 'samples') return 'Fresh strips · stretch enlarged';
  if (fig.view === 'loop') return `Copper · E\u00a0${fig.E / 1e9}\u00a0GPa · stretch enlarged`;
  if (fig.view === 'sketch') return 'a sketch, not to scale';
  return 'sketches, not to scale';
}

type Props = BenchClip & { fig: MaterialFig; live?: number; tap?: TapProps; clock?: DrawClock };

/** Whether the figure plays (the sheet shows its pause button): the loop, once the load comes off. */
export const materialPlays = (fig: MaterialFig, live?: number): boolean => fig.view === 'loop' && fig.play === true && fig.unload === true && live === undefined;

export function MaterialFigure({ fig, live, tap, clock = STILL, ...clip }: Props) {
  if (fig.view === 'loop') return <Loop key={materialPlays(fig, live) ? `clip-${fig.reach}` : 'plot'} fig={fig} live={live} {...clip} clock={clock} />;
  if (fig.view === 'samples') {
    if (fig.refineRelease) {
      const row = releaseTrial(live ?? 3);
      return <ProbeStrip key={row.load} row={row} clock={clock} />;
    }
    const row = cycleSamples[Math.min(cycleSamples.length-1,Math.max(0,Math.round(live ?? 4)))];
    return <SampleStrips row={row} clock={clock} />;
  }
  return <Sketch fig={fig} tap={tap} clock={clock} />;
}


// ── view: 'loop' ──

const LB = { x1: 52, x2: 318, y1: 60, y2: 145, eMax: 6, sMax: 300 };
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

type StripRecord = typeof cycleSamples[number];

// Illustrate a measured unload once per specimen; do not present its
// transient drawn position as a new reading or add new experimental data.
function ProbeStrip({ row, clock }: { row: StripRecord; clock: DrawClock }) {
  const duration = .54;
  const t = useOnceTime(duration, !clock.on, clock.on);
  const unloading = t < duration;
  const after = row.peak+(row.after-row.peak)*phaseOf(t,.1,duration-.1);
  return <SampleStrips row={row} after={after} unloading={unloading} clock={clock} closeUp />;
}

function SampleStrips({ row, after = row.after, unloading = false, clock, closeUp }: {
  row: StripRecord; after?: number; unloading?: boolean; clock: DrawClock; closeUp?: boolean;
}) {
  const { p, trace, bronze, detail, steel, guide } = useBench();
  const zero = 122;
  // The three fresh strips peak at 1.10 mm. Hold this same enlarged
  // scale across all of them so a 0.20 mm residual can actually be seen.
  const tenths = closeUp ? 12 : 20;
  const tick = closeUp ? 4 : 5;
  const gx = (mm:number)=>zero+1920*mm/tenths;
  const summary = 'A fresh strip at '+row.load+' N. Extension at peak load '+fixed(row.peak,2)+
    (unloading ? ' mm. Unloading now.' : ' mm. After unloading the extension is '+fixed(row.after,2)+' mm.');
  return <Group {...instrumentLabel(Platform.OS, summary)}>
    {stage(clock,PEN.axes,<Group>
      <Path d="M122 8V186" stroke={detail} strokeDasharray="4 4" strokeWidth={1.7}/>
      <Path d="M122 186H314" stroke={p.draw} strokeWidth={2}/>
      {Array.from({length:tenths+1},(_,i)=><Group key={i}>
        <Path d={'M'+gx(i/10)+',186v'+(i%tick===0?-10:-5)} stroke={detail} strokeWidth={1.3}/>
        {i%tick===0 && <LabText x={gx(i/10)} y={206} size={15} text={String(i/10)} quiet />}
      </Group>)}
      <LabText x={314} y={225} text="Extension / mm" anchor="end" quiet size={15}/>
      <LabText x={13} y={181} text="Original" anchor="start" quiet size={15}/>
      <LabText x={13} y={201} text="end" anchor="start" quiet size={15}/>
      <Path d="M70 186H116m-6 -5l6 5-6 5" stroke={detail} strokeWidth={1.7} fill="none"/>
      <Path d="M12,85H326" stroke={guide} strokeWidth={1.5}/>
    </Group>)}
    {stage(clock,PEN.curves,<Group>
      {[row.peak,after].map((mm,i)=>{
        const y = 52 + i*82;
        const ink = i===0 ? bronze : trace;
        return <Group key={i}>
          {closeUp && i===1 && <Path d={'M'+gx(row.peak)+',119V149'} stroke={bronze} strokeDasharray="4 4" strokeWidth={2}/>}
          <Strip start={18} end={gx(mm)} y={y} />
          <Rect x={gx(mm)-3} y={y-17} width={6} height={34} rx={2} fill={ink}/>
          {mm>0 && <Bracket start={zero} end={gx(mm)} at={y+22} ink={ink}/>}
          <Rect x={10} y={y-16} width={16} height={32} rx={3} fill={steel.edge}/>
          <Path d={'M14,'+(y-12)+'v23'} stroke={steel.highlight} strokeWidth={2.2} />
          <LabText x={12} y={y-30} text={i?(unloading?'Unloading':'Released'):'At '+row.load+' N'} anchor="start" size={17} />
          <LabText x={325} y={y-30} text={i&&unloading?'—':fixed(mm,2)+' mm'} anchor="end" primary ink={ink}/>
        </Group>;
      })}
    </Group>)}
  </Group>;
}

function Strip({start,end,y}: { start: number; end: number; y: number }) {
  const { copper } = useBench();
  return <Group>
    <Rect x={start} y={y-8} width={end-start} height={18} rx={3} fill={copper.side}/>
    <Rect x={start} y={y-8} width={end-start-1} height={14} rx={2} fill={copper.face}/>
    <Path d={'M'+(start+3)+','+(y-5)+'H'+(end-5)} stroke={copper.highlight} strokeWidth={2.5} />
  </Group>;
}

// The same cursor drives the enlarged copper end and both paths. At the
// turn only the peak is known; keep the return intercept hidden until the
// load is gone. The length of a line segment is not elapsed laboratory time.
function Loop({ fig, live, clock, ...clip }: Props & { clock: DrawClock }) {
  const { p, trace, leaf, bronze, guide, detail, steel } = useBench();
  const plays = materialPlays(fig,live);
  const duration = START_S + LOAD_S + UNLOAD_S;
  const elapsed = useBenchTime(plays?duration:0,{...clip,playing:clip.playing && !clock.on});
  const t = plays ? elapsed : duration;
  const loadShare = Math.min(1,Math.max(0,(t-START_S)/LOAD_S));
  const unloadShare = Math.min(1,Math.max(0,(t-START_S-LOAD_S)/UNLOAD_S));
  const { reach, stress, release } = copperReading(fig,live);
  const bend = Math.min(reach,COPPER.yieldStrain*1000);
  const perm = release?.permanent ?? 0;
  const loaded = partOf([
    [lx(0),ly(0)],
    [lx(bend),ly(loadingStress(bend/1000,fig.E)/1e6)],
    [lx(reach),ly(stress)],
  ],loadShare);
  const unloaded = partOf([[lx(reach),ly(stress)],[lx(perm),ly(0)]],unloadShare);
  const pen = (release && unloadShare>0?unloaded:loaded).at(-1)!;
  const strainNow = (pen[0]-lx(0))/(lx(1)-lx(0));
  const currentStress = (ly(0)-pen[1])/(ly(0)-ly(1));
  const done = t>=duration;
  const result = done?release:undefined;
  const end = 99+15*strainNow;
  const format = (e:number)=>e===0?'0':fixed(e,1)+' × 10⁻³';
  const state = result ? 'Released' : release && unloadShare>0?'Unloading':loadShare<1?'Loading':reach===0?'No load':'Under load';
  const note = reach===0 ? 'No stretch' : perm===0 ? 'Retraces the loading line' : 'Sloping return to zero stress';
  const summary = [
    'Stress in MPa against strain in thousandths. At strain '+format(reach)+', stress reaches '+fixed(stress,1)+' MPa.',
    result && note+'. Stress after release 0 MPa. Permanent strain '+format(perm)+'. Recovered strain '+format(result.recovered)+'.',
  ].filter(Boolean).join(' ');
  return <Group {...instrumentLabel(Platform.OS, summary)}>
    {stage(clock,PEN.axes,<Group>
      {[100,200,300].map(s=><Group key={s}>
        <Path d={'M52,'+ly(s)+'H318'} stroke={guide} strokeWidth={1.25}/>
        <LabText x={44} y={ly(s)+5} text={String(s)} quiet size={15} anchor="end"/>
      </Group>)}
      {[0,1,2,3,4,5,6].map(e=><Group key={e}>
        <Path d={'M'+lx(e)+','+LB.y1+'V'+LB.y2} stroke={guide} strokeWidth={1.25}/>
        <LabText x={lx(e)} y={LB.y2+19} text={String(e)} quiet size={15}/>
      </Group>)}
      <Path d={'M52,'+(LB.y1-4)+'V'+LB.y2+'H324'} stroke={p.draw} strokeWidth={2} fill="none"/>
      <LabText x={LB.x1} y={48} text="σ / MPa" quiet anchor="start" size={15}/>
      <LabText x={323} y={196} text="Strain / 10⁻³" anchor="end" size={16}/>
    </Group>)}
    {stage(clock,PEN.curves,<Group>
      <Strip start={16} end={end} y={17}/>
      <Rect x={8} y={2} width={16} height={31} rx={3} fill={steel.side}/>
      <Path d="M99 2V34" stroke={detail} strokeDasharray="4 4" strokeWidth={2} />
      <Rect x={end-3} y={4} width={6} height={26} rx={2} fill={result?trace:bronze}/>
      <LabText x={324} y={19} text={state} ink={result?trace:bronze} anchor="end" size={17}/>
      {/* Leave the peak on the plot. The gauge follows the pen, including at release. */}
      <LabText x={324} y={49} text={fixed(currentStress,0)+' MPa'} anchor="end" primary/>
      {loadShare>0 && <Path d={pathOf(loaded)} fill="none" stroke={bronze} strokeWidth={4} strokeLinejoin="round"/>}
      {release && unloadShare>0 && reach>0 && <Path d={pathOf(unloaded)} fill="none" stroke={trace}
        strokeWidth={3.5} strokeDasharray="7 4"/>}
      {loadShare===1 && <Circle cx={lx(reach)} cy={ly(stress)} r={5} fill={p.paper} stroke={bronze} strokeWidth={2.5}/>}
      {(!done || result) && <Group>
        <Circle cx={pen[0]} cy={pen[1]} r={6} stroke={trace} strokeWidth={2} fill={leaf.inner}/>
        <Circle cx={pen[0]} cy={pen[1]} r={2.4} fill={p.ink}/>
      </Group>}
    </Group>)}
    {stage(clock,PEN.labels,result ? <Group>
      {perm>0 && <Bracket start={lx(0)} end={lx(perm)} at={177} ink={bronze}/>}
      {reach>0 && <Bracket start={lx(perm)} end={lx(reach)} at={177} ink={trace}/>}
      <LabText x={8} y={222} text={'Left '+(perm===0?'0':fixed(perm,1))} ink={bronze} anchor="start" primary/>
      <LabText x={332} y={222} text={'Recovered '+fixed(result.recovered,1)} ink={trace} anchor="end" primary/>
    </Group> : <Group>
      <LabText x={10} y={222} text={'Strain '+format(strainNow)} ink={bronze} anchor="start" primary />
    </Group>)}
  </Group>;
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
  if (fig.view === 'loop' || fig.view === 'samples' || (fig.view === 'sketch' && !fig.targets)) return [];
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
  const { p, trace, leaf, guide, bronze } = useBench();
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
          {[.25,.5,.75,1].map(k=><Path key={k} d={'M'+SB.x1+','+Y(k)+'H'+x2+'M'+X(k)+','+SB.y1+'V'+SB.y2}
            stroke={guide} strokeWidth={1.2}/> )}
          <Path d={`M${SB.x1},${SB.y1 - 8} V${SB.y2} H${x2 + 4}`} stroke={p.draw} strokeWidth={2} fill="none" />
          <LabText x={SB.x1 + 6} y={sketch ? 18 : SB.y1 - 8} text="Stress" quiet size={16} anchor="start" />
          <LabText x={x2} y={SB.y2 + (sketch ? 22 : 14)} text="Strain" quiet size={16} anchor="end" />
        </Group>,
      )}
      {tap && fig.view !== 'sketch' && <TapBoxes targets={materialTargets(fig)} tap={tap} />}
      {stage(
        clock,
        PEN.curves,
        fig.view === 'sketch' ? (
          <Group>
            <Path d={ductile} stroke={trace} strokeWidth={4} fill="none" strokeLinejoin="round" />
            {(['P', 'E', 'Y', 'U'] as const).map((id) => (
              <Circle key={id} cx={X(d[id].x)} cy={Y(d[id].y)} r={3.8} fill={p.ink} />
            ))}
            <Path d={cross(d.B.x, d.B.y)} stroke={bronze} strokeWidth={3} />
          </Group>
        ) : (
          <Group>
            {(['A', 'B', 'C'] as const).map((id) => {
              const cv = COMPARE[id];
              const end = cv.path[cv.path.length - 1];
              return (
                <Group key={id}>
                  <Path d={poly(cv.path)} stroke={trace} strokeWidth={4} fill="none" strokeLinejoin="round" />
                  <Path d={cross(end[0], end[1])} stroke={bronze} strokeWidth={3} />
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
            const edge = !picking ? p.ink : marked === 'right' ? p.ok : marked === 'wrong' ? p.bad : selected ? p.select : trace;
            return <Group key={id}>
              {source && <Path d={`M${q.x},${q.y} L${X(source.x)},${Y(source.y)}`} stroke={p.label} strokeWidth={1.7} fill="none" />}
              {picking && (selected || marked) && <Circle cx={q.x} cy={q.y} r={19} stroke={edge} strokeWidth={2} fill="none" />}
              <Circle cx={q.x} cy={q.y} r={picking ? 16 : 12} fill={fill} stroke={edge} strokeWidth={picking ? 1.8 : stroke.thin} />
              <LabText x={q.x} y={q.y + 6.5} text={id} ink={p.ink} primary={picking} size={18} />
            </Group>;
          })}
          {fig.view === 'sketch' && !fig.targets && (
            <Group>
              {LEGEND.map(([id, a, b], i) => {
                const y = [29, 82, 112, 142, 194][i];
                return (
                  <Group key={id}>
                    <Circle cx={214} cy={y - 5} r={10} fill={leaf.inner} stroke={trace} strokeWidth={stroke.thin} />
                    <LabText x={214} y={y} text={id} ink="#16212D" size={14} />
                    <LabText x={230} y={y} text={a} quiet size={14} anchor="start" />
                    {b && <LabText x={id === 'B' ? 230 : 205} y={y + 24} text={b} quiet size={14} anchor="start" />}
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
