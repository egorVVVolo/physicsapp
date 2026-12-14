// FIG: a spring hanging from a clamp stand beside a cm ruler (src/physics/springs), Hooke's law.
// One spring, or two side by side: the whole spring and one half cut from the same spring. A weight hangs on each,
// or waits on the bench under it; once it is hung, the spring stretches and the weight bobs and settles by the model
// (a damped load on a spring, bobStep), never by eye. A dashed line marks where the end was with no load.
// On the right: the readings (one column per spring), the halves (a paint mark on the middle coil, read on the ruler
// with no load and loaded), or a force–extension graph traced by the explore's point (the slider = the load).
// `view: 'lines'`: only a large force–extension graph, one line per stiffness; the letters at the line ends are tap targets.
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { cancelAnimation, Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import { springContact } from '@/physics/material-depth';
import { Circle, G as Group, Line, Path, Rect } from 'react-native-svg';
import { fixed } from '@/physics/format';
import { bobOmega, bobStep, type Bob } from '@/physics/springs';
import type { SpringFig, SpringHang } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { motion, stroke } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/parts';
import { STILL, useFrame, type DrawClock } from './anim';
import { DrawnFade, DrawnPath, ForceArrow, MonoLabel } from './draw';
import { LabText, Helix, Mass, Rail, Bracket, useBench } from './MaterialsBench';
import { MaterialScope } from './MaterialScope';
import type { TapProps, TapTarget } from './Sheet';
import { stage, TapBoxes } from './kit';
import { detectorGap, instrumentLabel, springColumns, stand } from './materials-readings';

export const SPRING_VB = { w: 340, h: 230 };

const PEN = { ground: [0, 0.25], stand: [0.1, 0.45], springs: [0.35, 0.7], labels: [0.65, 0.98] } as const;
const BENCH = stand.bench;
const TOP = stand.top; // the top of every spring
const K = stand.cm; // viewBox units per cm
const COILS = 10; // coils in the whole spring
const BLOCK = { h: stand.weightHeight, hook: stand.hook };
const KF = 10; // viewBox units per newton (T and W)

const Y = (cm: number) => TOP + cm * K;
/** "NO LOAD" → "No load": no capitals on a style-3 sheet. */
const title = (name: string) => name.charAt(0) + name.slice(1).toLowerCase();

export function springParams(fig: SpringFig): string {
  if (fig.view === 'lines') return 'force against extension';
  if (fig.rulerOriginCm !== undefined) return 'Clamp at '+fixed(fig.rulerOriginCm,1)+' cm';
  const whole = fig.springs.some((s) => s.part !== 1);
  return `${whole ? 'Whole spring unloaded' : 'Unloaded'}: ${fixed(fig.L0 * 100, 1)} cm`;
}

type Reading = ReturnType<typeof springColumns>[number];
const spoken = { load: ['load', 'N'], length: ['length', 'cm'], ext: ['extension', 'cm'], k: ['stiffness', 'newtons per metre'] };

function shiftedReadings(origin: number, n: Reading) {
  const start = origin + n.L0 * 100;
  return [
    ['No load', fixed(start, 1) + ' cm'],
    ['Hook at rest', fixed(start + n.rest * 100, 1) + ' cm'],
    ['Extension', n.values.ext + ' cm'],
  ];
}

function springSummary(fig: SpringFig, nums: Reading[]) {
  if (fig.rulerOriginCm !== undefined) {
    const readings = shiftedReadings(fig.rulerOriginCm, nums[0]).map(row => row.join(' '));
    return [springParams(fig), nums[0].values.load+' N', ...readings].join('. ');
  }
  if (fig.panel === 'graph') {
    const n = nums[0];
    return `Force against extension at rest. ${n.values.load} N, ${n.values.ext} cm.`;
  }
  if (fig.panel === 'halves') {
    const n = nums[0];
    const half = fig.ask?.row === 'half' ? 'unknown' : `${fixed(n.rest * 50, 1)} cm`;
    return `Ruler in cm. Applied load increases from 0 to ${n.values.load} N. Mark: ${fixed(n.L0 * 50, 1)} to ${fixed((n.L0 + n.rest) * 50, 1)}. End: ${fixed(n.L0 * 100, 1)} to ${n.values.length}. Lower half extension: ${half}.`;
  }
  return nums.map((n, i) => {
    const s = fig.springs[i];
    const facts = [(nums.length === 2 ? (i === 0 ? 'A: ' : 'B: ') : '') + title(s.name)];
    if (!n.hung && n.weight > 0) facts.push(`${fixed(n.weight, 1)} N weight on bench`);
    for (const row of fig.rows ?? ['load', 'length']) {
      const [name, unit] = spoken[row];
      const v = n.values[row];
      facts.push(`${name} ${v === '?' ? 'unknown' : v === '—' ? 'not measured' : v + ' ' + unit}`);
    }
    if (s.mark) facts.push('mark on middle coil');
    if (s.pull && n.hung) facts.push(`downward weight ${n.values.load} N, upward tension ${s.pull === 'shown' ? n.values.load + ' N' : 'unknown'}`);
    return facts.join(', ') + '.';
  }).join(' ');
}

const settled = (targets: number[]) => targets.map((x): Bob => ({ x, v: 0 }));

/** Pause holds the current position and velocity. Changing the load while
 * paused is a deliberate static measurement, just like reduced motion. */
function useBobs(targets: number[], omegas: number[], running: boolean): Bob[] {
  const reduced = useReducedMotionPref();
  const key = targets.map((x) => x.toFixed(5)).join(',');
  const [frame, setFrame] = useState(() => ({ key, bobs: settled(targets) }));
  const positions = useRef(frame.bobs);
  const changed = frame.key !== key;
  const moving = changed || frame.bobs.some((b, i) => b.x !== targets[i] || b.v !== 0);
  const snap = moving && (reduced || (!running && changed));
  useEffect(() => {
    if (!snap) return;
    positions.current = settled(targets);
    setFrame({ key, bobs: positions.current });
    // `targets` is read through `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, snap]);
  useFrame(
    running && moving && !snap,
    (dt) => {
      const next = targets.map((x, i) => bobStep(positions.current[i] ?? { x, v: 0 }, x, omegas[i], stand.damping, dt));
      const calm = next.every((b, i) => Math.abs(b.x - targets[i]) < 1e-5 && Math.abs(b.v) < 1e-4);
      positions.current = calm ? settled(targets) : next;
      setFrame({ key, bobs: positions.current });
      return !calm;
    },
    key,
  );
  return snap ? settled(targets) : frame.bobs;
}

type Props = { fig: SpringFig; live?: number; playing: boolean; tap?: TapProps; clock?: DrawClock; opening?: boolean };

export function SpringFigure({ fig, live, playing, tap, clock = STILL, opening }: Props) {
  if (fig.view === 'lines') return <LinesGraph fig={fig} tap={tap} clock={clock} />;
  if (fig.panel === 'graph') return <SpringScope fig={fig} live={live} playing={playing} clock={clock} />;
  return <Hanging fig={fig} live={live} playing={playing} clock={clock} opening={opening} />;
}

function Hanging({ fig, live, playing, clock, opening }: Props & { clock: DrawClock }) {
  const { guide, detail, steel } = useBench();
  const nums = springColumns(fig, live);
  const compare = opening && nums.length === 2 && !nums[0].hung && nums[1].hung && nums[0].L0 === nums[1].L0;
  const bobs = useBobs(
    nums.map(n => n.rest),
    nums.map(n => bobOmega(n.k, Math.max(.5, n.load))),
    playing && !clock.on && !compare,
  );
  const pair = nums.length === 2;
  const lanes = pair ? [84, 252] : [104];
  const right = pair ? 319 : 154;

  return (
    <Group {...instrumentLabel(Platform.OS, springSummary(fig, nums))}>
      {stage(clock, PEN.ground, <Group>
        <Path d={'M15,'+BENCH+'H'+right} stroke={guide} strokeWidth={4} strokeLinecap="round" />
        {!pair && <Path d="M25 17V207 M104 17V40" stroke={steel.edge} strokeWidth={5}/>}
      </Group>)}
      {stage(clock, PEN.stand, <Group>
        {pair ? fig.springs.map((s, i) => <LabText key={i} x={lanes[i]} y={19} size={18} text={title(s.name)} />) : <Ruler origin={fig.rulerOriginCm} />}
        <Rail x={15} y={pair?TOP-14:8} w={right-15} />
      </Group>)}
      {stage(clock, PEN.springs, <Group>
        {nums.map((n, i) => (
          <Hanger key={i} s={fig.springs[i]} cx={lanes[i]} n={n}
            extension={n.hung ? (bobs[i]?.x ?? n.rest) : 0} pair={pair} compare={compare} />
        ))}
      </Group>)}
      {stage(clock, PEN.labels, compare ? <Group>
        {nums.map((n, i) => <LabText key={i} x={lanes[i]} y={198} text={n.values.length+' cm'} primary />)}
        {fig.rows?.includes('ext')
          ? <ExtensionGauge loaded={nums[1]} />
          : <Path d={'M94,'+Y(nums[0].L0*100)+'H224'} stroke={detail} strokeDasharray="5 5" strokeWidth={2} />}
      </Group> : pair ? <Group>
        {nums.map((n,i) => <PairReading key={i} x={lanes[i]} n={n} fig={fig} />)}
        <Path d="M168,52V208" stroke={guide} strokeWidth={1.4} />
      </Group> : <ReadingPlate fig={fig} n={nums[0]} />)}
      {!pair && <Path d="M18 215H149" stroke={detail} strokeWidth={2} strokeLinecap="round" />}
    </Group>
  );
}

// On “Show extension” measure only the gap between the two hooks. Leave
// the absolute lengths and spring positions in place for comparison.
function ExtensionGauge({ loaded }: { loaded: Reading }) {
  const { trace, detail } = useBench();
  const start = Y(loaded.L0 * 100);
  const end = Y((loaded.L0 + loaded.rest) * 100);
  const reduced = useReducedMotionPref();
  const t = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    t.set(reduced ? 1 : withTiming(1, { duration: motion.base, easing: Easing.out(Easing.quad) }));
    return () => cancelAnimation(t);
  }, [reduced, t]);
  return <Group>
    <LabText x={168} y={start-16} text={'+'+loaded.values.ext+' cm'} primary ink={trace} />
    <Path d={'M94,'+start+'H152 M184,'+end+'H242'} stroke={detail} strokeDasharray="5 5" strokeWidth={2} />
    <Path d={'M157,'+start+'H179 M157,'+end+'H179'} stroke={trace} strokeWidth={4} strokeLinecap="round" />
    <DrawnPath testID="spring-extension" d={'M168,'+start+'V'+end} len={end-start}
      clock={reduced ? STILL : { on: true, t }} from={0} to={1}
      stroke={trace} strokeWidth={4} strokeLinecap="round" />
  </Group>;
}

function Ruler({ origin = 0 }: { origin?: number }) {
  const { steel, p, ground } = useBench();
  const ticks = Array.from({length: 23}, (_,cm) => 'M57,'+Y(cm)+'h'+(cm%5===0?-10:-5));
  return <Group>
    <Rect x={16} y={29} width={43} height={172} fill={steel.edge} rx={4} />
    <Rect x={16} y={29} width={41} height={169} fill={ground} rx={3} />
    <Path d={ticks.join(' ')} stroke={p.label} strokeWidth={1.4} />
    {[0,5,10,15,20].map(cm => <LabText key={cm} x={32} y={Y(cm)+5} text={String(origin + cm)} size={15}/>)}
    <LabText x={37} y={191} text="cm" quiet size={15}/>
  </Group>;
}

function Hanger({ s, n, cx, extension, pair, compare }: {
  s: SpringHang; n: Reading; cx: number; extension: number; pair: boolean; compare?: boolean;
}) {
  const { p, detail, steel, trace, bronze } = useBench();
  const bottom = Y((n.L0 + extension)*100);
  const zero = Y(n.L0*100);
  const markY = (TOP+bottom)/2;
  const halfY = (TOP+zero)/2;
  const pending = !n.hung && n.weight > 0;
  const top = pending ? (pair ? 142 : BENCH-BLOCK.h) : bottom+BLOCK.hook;
  const pull = n.hung && s.pull;
  const weight = fixed(n.weight,1)+' N';
  return <Group>
    {!compare && <Path d={'M'+(pair?cx-57:57)+','+zero+'H'+(cx+40)+(s.mark?'M57,'+halfY+'H'+(cx+26):'')}
      stroke={detail} strokeDasharray="4 4" strokeWidth={1.6} />}
    <Helix x={cx} y={TOP} length={bottom-TOP} turns={Math.max(2,Math.round(COILS*s.part))} radius={pair?21:18} />
    {s.mark && <Rect x={cx-20} y={markY-3} width={40} height={6} rx={3} fill={bronze} />}
    {!pair && <Path d={'M57,'+bottom+'H'+cx} stroke={trace} strokeWidth={2.2} />}
    {!compare && !pull && n.hung && bottom>zero &&
      <Bracket start={zero} end={bottom} at={cx+(pair?42:36)} vertical ink={trace}/>}
    <Circle cx={cx} cy={bottom+2} r={3} stroke={steel.edge} fill="none" strokeWidth={2} />
    {pending && <Group>
      <LabText x={cx} y={top-15} text="On bench" quiet/>
      {pair && <Path d={'M'+(cx-57)+','+(top+BLOCK.h)+'h114'} stroke={detail} strokeWidth={3} strokeLinecap="round" />}
    </Group>}
    {n.weight>0 && <Mass x={cx} y={top} w={68} h={BLOCK.h} text={pull?undefined:weight} />}
    {pull && <Group>
      <ForceArrow x1={cx} y1={markY} x2={cx} y2={markY-(pull==='shown'?n.load*KF:20)}
        color={p.force} width={5} dashed={pull!=='shown'} />
      <Circle cx={cx} cy={markY} r={3} fill={p.force}/>
      <LabText x={cx+27} y={markY-7} text={pull==='shown'?'T = '+weight:'T ?'} ink={p.forceText} anchor="start" primary/>
      <ForceArrow x1={cx} y1={top+12} x2={cx} y2={top+12+n.load*KF} color={p.force} width={5} />
      <LabText x={cx+17} y={top+43} text={'W = '+weight} ink={p.forceText} anchor="start" primary/>
    </Group>}
  </Group>;
}

// Keep comparisons beneath the corresponding spring. The plate shows
// equilibrium readings, even while the mass settles after a slider change.
function PairReading({ x, n, fig }: { x: number; n: Reading; fig: SpringFig }) {
  const { trace, p } = useBench();
  const ext = fig.rows?.includes('ext');
  const k = fig.rows?.includes('k');
  const reading = ext ? 'Δx '+n.values.ext : 'L '+n.values.length;
  return <Group>
    <LabText x={x} y={k?187:198} text={reading+' cm'} size={22} primary ink={ext?trace:p.ink} />
    {k && <LabText x={x} y={208} text={n.values.k==='—'?'k —':'k '+n.values.k+' N m⁻¹'} quiet size={15} />}
  </Group>;
}

function ReadingPlate({ fig, n }: { fig: SpringFig; n: Reading }) {
  const { detail, bronze, trace, guide } = useBench();
  if (fig.rulerOriginCm !== undefined) return <Group>
    {shiftedReadings(fig.rulerOriginCm, n).map(([label, value], i) => <Group key={label}>
      <LabText x={244} y={26+68*i} text={label} quiet />
      <LabText x={244} y={55+68*i} text={value} ink={i===2?trace:undefined} size={22} primary />
    </Group>)}
  </Group>;
  const s = fig.springs[0];
  const halves = fig.panel==='halves';
  const zero = fixed(n.L0*100,1);
  const rows = halves ? [
    ['Mark / cm', fixed(n.L0*50,1)+' → '+fixed((n.L0+n.rest)*50,1)],
    ['End / cm', zero+' → '+n.values.length],
    ['Lower half Δx', (fig.ask?.row==='half'?'?':fixed(n.rest*50,1))+' cm'],
  ] : s.mark ? [
    ['Paint mark', fixed((n.L0+n.rest)*50,1)+' cm'],
    ['End', n.values.length+' cm'],
  ] : [
    ['Length', n.values.length+' cm'],
    ['Extension', n.values.ext+' cm'],
  ];
  const cx = s.pull?276:248;
  return <Group>
    <LabText x={cx} y={25} size={16} text={halves?'0 → '+n.values.load+' N':n.hung?'At rest':'No load'} />
    {rows.map(([label, value], i) => {
      const y = (halves?50:77)+i*(halves?61:76);
      return <Group key={label}>
        <Path d={'M'+(cx-56)+','+(y-18)+'h112'} stroke={guide} strokeWidth={1.6}/>
        <LabText x={cx} y={y} text={label} quiet size={15} />
        <LabText x={cx} y={y+(halves?26:31)} text={value} size={22} primary
          ink={i===0?(s.mark?bronze:detail):trace} />
      </Group>;
    })}
  </Group>;
}

// Sweep an actuator along a sprung rail. The two vertical marks are the
// zero-load end and the optical target, not two competing ruler origins.
function SpringScope({ fig, live, playing, clock }: { fig: SpringFig; live?: number; playing: boolean; clock: DrawClock }) {
  const { p, trace, bronze, detail, steel } = useBench();
  const cols = springColumns(fig,live);
  const n = cols[0];
  const omega = bobOmega(n.k, Math.max(.5, n.load));
  const [bob] = useBobs([n.rest], [omega], playing && !clock.on);
  const actual = bob.x;
  const target = fig.alignExtension;
  const aligned = target !== undefined && springContact(n.rest, actual, target, { speed: bob.v, omega });
  const gap = target === undefined ? null : detectorGap(n.rest, target);
  const readout = target === undefined ? 'Δx ' + n.values.ext + ' cm'
    : aligned ? 'Aligned ' + fixed(target, 1) + ' cm' : gap ?? 'Settling…';
  const status = target===undefined ? '' : ' Optical mark at '+fixed(target,1)+' cm of extension. '+
    (aligned ? 'Aligned after settling.' : 'Not aligned. ' + (gap ? gap + ' at rest.' : 'Settling.'));
  const at = (m:number) => 25+m*880;
  const end = at(n.L0+actual);
  const zero = at(n.L0);
  const detect = target===undefined ? undefined : at(n.L0+target/100);
  const ink = aligned?trace:bronze;
  return <Group {...instrumentLabel(Platform.OS,springSummary(fig,cols)+status)}>
    {stage(clock,PEN.stand,<Group>
      <Rail x={12} y={64} w={314} h={10}/>
      <Path d={'M'+zero+',27V62'} stroke={detail} strokeDasharray="5 4" strokeWidth={2}/>
      {detect!==undefined && <Group>
        <Path d={'M'+detect+',25V61'} stroke={ink} strokeDasharray={aligned?undefined:'6 4'} strokeWidth={2.6}/>
        <Rect x={detect-10} y={25} width={20} height={11} rx={4} fill={steel.side}/>
        <Circle cx={detect} cy={30} r={4.5} fill={ink}/>
      </Group>}
    </Group>)}
    {stage(clock,PEN.springs,<Group>
      <Helix x={25} y={50} horizontal length={end-25} turns={12} radius={14}/>
      <Rect x={12} y={31} width={14} height={37} rx={4} fill={steel.edge}/>
      <Rect x={end-3} y={34} width={9} height={32} rx={4} fill={trace}/>
      {n.hung && <ForceArrow x1={end+9} x2={end+19+8*n.load} y1={50} y2={50} width={5} color={p.force}/>}
      <LabText x={12} y={23} text={readout} primary ink={target===undefined?trace:ink} anchor="start"/>
    </Group>)}
    {stage(clock,PEN.labels,<MaterialScope x={n.rest*100} y={n.load}
      xAxis={{max:12,ticks:[0,4,8,12],label:'Extension / cm'}} yAxis={{max:6,ticks:[2,4,6],label:'Force / N'}}
      target={target} matched={aligned}/>)}
  </Group>;
}

// ── view: 'lines' ──

const LG = { x1: 56, x2: 318, y1: 18, y2: 196, xMax: 14, fMax: 7 };
const lx = (cm: number) => LG.x1 + (cm / LG.xMax) * (LG.x2 - LG.x1);
const ly = (F: number) => LG.y2 - (F / LG.fMax) * (LG.y2 - LG.y1);

/** Where a line of stiffness k ends (at 6 N or at 12 cm, whichever first) and where its letter sits, just beyond. */
function lineEnd(k: number) {
  const cm = Math.min(12, (6 / k) * 100);
  const F = (k * cm) / 100;
  const ex = lx(cm);
  const ey = ly(F);
  const len = Math.hypot(ex - lx(0), ey - ly(0));
  return { ex, ey, tx: ex + ((ex - lx(0)) / len) * 16, ty: ey + ((ey - ly(0)) / len) * 16 };
}

export function springTargets(fig: SpringFig): TapTarget[] {
  if (fig.view !== 'lines') return [];
  return (fig.lines ?? []).map((l) => {
    const e = lineEnd(l.k);
    return { id: l.id, x: e.tx - 20, y: e.ty - 20, w: 40, h: 40, label: `line ${l.id}` };
  });
}

function LinesGraph({ fig, tap, clock }: { fig: SpringFig; tap?: TapProps; clock: DrawClock }) {
  const { palette: p, soft } = useTheme();
  const grid: string[] = [];
  for (let f = 1; f <= LG.fMax; f++) grid.push(`M${LG.x1},${ly(f)} H${LG.x2}`);
  for (let c = 2; c <= LG.xMax; c += 2) grid.push(`M${lx(c)},${LG.y1} V${LG.y2}`);
  return (
    <Group>
      <DrawnFade clock={clock} from={0} to={0.4}>
        <Path d={grid.join(' ')} stroke={p.paperLine} strokeWidth={stroke.hair} />
        <Path d={`M${LG.x1},${LG.y1 - 4} V${LG.y2} H${LG.x2 + 4}`} stroke={p.draw} strokeWidth={stroke.thin} fill="none" />
        {[2, 4, 6].map((f) => (
          <MonoLabel key={f} x={LG.x1 - 6} y={ly(f) + 3} text={`${f}`} color={p.label} size={14} anchor="end" />
        ))}
        {[0, 4, 8, 12].map((c) => (
          <MonoLabel key={c} x={lx(c)} y={LG.y2 + 13} text={`${c}`} color={p.label} size={14} />
        ))}
        <MonoLabel x={LG.x1 - 30} y={LG.y1 + 4} text="F / N" color={p.label} size={14} anchor="start" />
        <MonoLabel x={LG.x2} y={LG.y2 + 27} text="Δx / cm" color={p.label} size={14} anchor="end" />
      </DrawnFade>
      {tap && <TapBoxes targets={springTargets(fig)} tap={tap} />}
      <DrawnFade clock={clock} from={0.4} to={0.95}>
        {(fig.lines ?? []).map((l) => {
          const e = lineEnd(l.k);
          return (
            <Group key={l.id}>
              <Line x1={lx(0)} y1={ly(0)} x2={e.ex} y2={e.ey} stroke={soft.A.edge} strokeWidth={4} />
              <MonoLabel x={e.tx} y={e.ty + 4} text={l.id} color={p.ink} size={16} />
            </Group>
          );
        })}
      </DrawnFade>
    </Group>
  );
}
