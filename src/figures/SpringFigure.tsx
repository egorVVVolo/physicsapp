// FIG: a spring hanging from a clamp stand beside a cm ruler (src/physics/springs), Hooke's law.
// One spring, or two side by side: the whole spring and one half cut from the same spring. A weight hangs on each,
// or waits on the bench under it; once it is hung, the spring stretches and the weight bobs and settles by the model
// (a damped load on a spring, bobStep), never by eye. A dashed line marks where the end was with no load.
// On the right: the readings (one column per spring), the halves (a paint mark on the middle coil, read on the ruler
// with no load and loaded), or a force–extension graph traced by the explore's point (the slider = the load).
// `view: 'lines'`: only a large force–extension graph, one line per stiffness; the letters at the line ends are tap targets.
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { springContact } from '@/physics/material-depth';
import { Circle, G as Group, Line, Path, Rect } from 'react-native-svg';
import { fixed } from '@/physics/format';
import { bobOmega, bobStep, type Bob } from '@/physics/springs';
import type { SpringFig, SpringHang } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/parts';
import { STILL, useFrame, type DrawClock } from './anim';
import { DrawnFade, ForceArrow, MonoLabel } from './draw';
import { LabText, Helix, Mass, Rail, Bracket, useBench } from './MaterialsBench';
import type { TapProps, TapTarget } from './Sheet';
import { stage, TapBoxes } from './kit';
import { instrumentLabel, springColumns, stand } from './materials-readings';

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
  const whole = fig.springs.some((s) => s.part !== 1);
  return `${whole ? 'Whole spring unloaded' : 'Unloaded'}: ${fixed(fig.L0 * 100, 1)} cm`;
}

type Reading = ReturnType<typeof springColumns>[number];
const spoken = { load: ['load', 'N'], length: ['length', 'cm'], ext: ['extension', 'cm'], k: ['stiffness', 'newtons per metre'] };

function springSummary(fig: SpringFig, nums: Reading[]) {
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

/** Each spring's extension now: it follows its resting extension like a load on a spring, bobbing and settling. */
function useBobs(targets: number[], omegas: number[], running: boolean): number[] {
  const reduced = useReducedMotionPref();
  const [state] = useState(() => ({ bobs: targets.map((x): Bob => ({ x, v: 0 })), calm: 0 }));
  const [xs, setXs] = useState(targets);
  const key = targets.map((x) => x.toFixed(5)).join(',');
  const still = reduced || !running;
  useEffect(() => {
    state.calm = 0;
    if (!still) return;
    state.bobs = targets.map((x) => ({ x, v: 0 }));
    setXs(targets);
    // `targets` is read through `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, still, state]);
  useFrame(
    !still,
    (dt) => {
      state.bobs = targets.map((x, i) => bobStep(state.bobs[i] ?? { x, v: 0 }, x, omegas[i], stand.damping, dt));
      setXs(state.bobs.map((b) => b.x));
      const calm = state.bobs.every((b, i) => Math.abs(b.x - targets[i]) < 1e-5 && Math.abs(b.v) < 1e-4);
      state.calm = calm ? state.calm + 1 : 0;
      return state.calm <= 10; // settled: stop until the target moves again
    },
    key,
  );
  return still ? targets : xs;
}

type Props = { fig: SpringFig; live?: number; playing: boolean; tap?: TapProps; clock?: DrawClock };

export function SpringFigure({ fig, live, playing, tap, clock = STILL }: Props) {
  if (fig.view === 'lines') return <LinesGraph fig={fig} tap={tap} clock={clock} />;
  return <Hanging fig={fig} live={live} playing={playing} clock={clock} />;
}

function Hanging({ fig, live, playing, clock }: { fig: SpringFig; live?: number; playing: boolean; clock: DrawClock }) {
  const { guide, detail, steel, trace, bronze } = useBench();
  const nums = springColumns(fig, live);
  const xs = useBobs(
    nums.map(n => n.rest),
    nums.map(n => bobOmega(n.k, Math.max(.5, n.load))),
    playing && !clock.on,
  );
  const pair = nums.length === 2;
  const lanes = pair ? [84, 252] : [104];
  const right = pair ? 319 : 154;
  const target = fig.alignExtension;
  const actual = xs[0] ?? nums[0].rest;
  const aligned = target !== undefined && springContact(nums[0].rest, actual, target);
  const detector = target === undefined ? null : Y(nums[0].L0*100+target);
  const status = target === undefined ? '' : ' Optical mark at '+fixed(target,1)+' cm of extension. '+(aligned?'Aligned after settling.':'Not aligned.');
  return (
    <Group {...instrumentLabel(Platform.OS, springSummary(fig, nums)+status)}>
      {stage(clock, PEN.ground, <Group>
        <Path d={'M15,'+BENCH+'H'+right} stroke={guide} strokeWidth={4} strokeLinecap="round" />
        {!pair && <Path d="M25 17V207 M104 17V40" stroke={steel.edge} strokeWidth={5}/>}
      </Group>)}
      {stage(clock, PEN.stand, <Group>
        {pair ? fig.springs.map((s, i) => <LabText key={i} x={lanes[i]} y={19} size={18} text={title(s.name)} />) : <Ruler />}
        <Rail x={15} y={pair?TOP-14:8} w={right-15} />
      </Group>)}
      {stage(clock, PEN.springs, <Group>
        {detector !== null && <Group>
          <Line x1={62} x2={159} y1={detector} y2={detector} stroke={aligned?trace:bronze} strokeDasharray={aligned?undefined:'4 4'} strokeWidth={2}/>
          <Rect x={155} y={detector-9} width={16} height={18} rx={4} fill={steel.edge}/>
          <Circle cx={161} cy={detector} r={4.5} fill={aligned?trace:bronze}/>
        </Group>}
        {nums.map((n, i) => (
          <Hanger key={i} s={fig.springs[i]} cx={lanes[i]} n={n}
            extension={n.hung ? (xs[i] ?? n.rest) : 0} pair={pair} />
        ))}
      </Group>)}
      {stage(clock, PEN.labels, pair ? <Group>
        {nums.map((n,i) => <PairReading key={i} x={lanes[i]} n={n} fig={fig} />)}
        <Path d="M168,52V208" stroke={guide} strokeWidth={1.4} />
      </Group> : fig.panel==='graph' ? <TraceGraph n={nums[0]} target={target} aligned={aligned} />
        : <ReadingPlate fig={fig} n={nums[0]} />)}
      {!pair && <Path d="M18 215H149" stroke={detail} strokeWidth={2} strokeLinecap="round" />}
    </Group>
  );
}

function Ruler() {
  const { steel, p, ground } = useBench();
  const ticks = Array.from({length: 23}, (_,cm) => 'M57,'+Y(cm)+'h'+(cm%5===0?-10:-5));
  return <Group>
    <Rect x={16} y={29} width={43} height={172} fill={steel.edge} rx={4} />
    <Rect x={16} y={29} width={41} height={169} fill={ground} rx={3} />
    <Path d={ticks.join(' ')} stroke={p.label} strokeWidth={1.4} />
    {[0,5,10,15,20].map(cm => <LabText key={cm} x={32} y={Y(cm)+5} text={String(cm)} size={15}/>)}
    <LabText x={37} y={191} text="cm" quiet size={15}/>
  </Group>;
}

function Hanger({ s, n, cx, extension, pair }: {
  s: SpringHang; n: Reading; cx: number; extension: number; pair: boolean;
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
    <Path d={'M'+(pair?cx-57:57)+','+zero+'H'+(cx+40)+(s.mark?'M57,'+halfY+'H'+(cx+26):'')}
      stroke={detail} strokeDasharray="4 4" strokeWidth={1.6} />
    <Helix x={cx} y={TOP} length={bottom-TOP} turns={Math.max(2,Math.round(COILS*s.part))} radius={pair?21:18} />
    {s.mark && <Rect x={cx-20} y={markY-3} width={40} height={6} rx={3} fill={bronze} />}
    {!pair && <Path d={'M57,'+bottom+'H'+cx} stroke={trace} strokeWidth={2.2} />}
    {!pull && n.hung && bottom>zero &&
      <Bracket start={zero} end={bottom} at={cx+(pair?42:36)} vertical ink={trace}/>}
    <Circle cx={cx} cy={bottom+2} r={3} stroke={steel.edge} fill="none" strokeWidth={2} />
    {pending && <Group>
      <LabText x={cx} y={top-15} text="On bench" quiet/>
      {pair && <Path d={'M'+(cx-57)+','+(top+BLOCK.h)+'h114'} stroke={detail} strokeWidth={3} strokeLinecap="round" />}
    </Group>}
    {n.weight>0 && <Mass x={cx} y={top} w={68} h={BLOCK.h} text={pull?undefined:weight} />}
    {pull && <Group>
      <ForceArrow x1={cx} y1={markY} x2={cx} y2={markY-(pull==='shown'?n.load*KF:20)}
        color={p.force} width={3} dashed={pull!=='shown'} />
      <Circle cx={cx} cy={markY} r={3} fill={p.force}/>
      <LabText x={cx+27} y={markY-7} text={pull==='shown'?'T = '+weight:'T ?'} ink={p.forceText} anchor="start"/>
      <ForceArrow x1={cx} y1={top+12} x2={cx} y2={top+12+n.load*KF} color={p.force} width={3} />
      <LabText x={cx+17} y={top+43} text={'W = '+weight} ink={p.forceText} anchor="start"/>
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
    <LabText x={x} y={k?187:198} text={reading+' cm'} size={19} ink={ext?trace:p.ink} />
    {k && <LabText x={x} y={208} text={n.values.k==='—'?'k —':'k '+n.values.k+' N m⁻¹'} quiet size={15} />}
  </Group>;
}

function ReadingPlate({ fig, n }: { fig: SpringFig; n: Reading }) {
  const { detail, bronze, trace, guide } = useBench();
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
        <LabText x={cx} y={y+(halves?26:31)} text={value} size={halves?19:22}
          ink={i===0?(s.mark?bronze:detail):trace} />
      </Group>;
    })}
  </Group>;
}

function TraceGraph({ n, target, aligned }: { n: Reading; target?: number; aligned: boolean }) {
  const { guide, trace, p, leaf, bronze } = useBench();
  const gx = (cm:number) => 195+cm/12*129;
  const gy = (F:number) => 171-F/6*109;
  const x = gx(n.rest*100);
  const y = gy(n.load);
  return <Group>
    <LabText x={334} y={17} text={target === undefined ? 'At rest: Δx '+n.values.ext+' cm' : (aligned?'Aligned · ':'Target · ')+fixed(target,1)+' cm'}
      anchor="end" ink={target!==undefined&&!aligned?bronze:trace} size={16} />
    <LabText x={195} y={46} text="F / N" quiet anchor="start" />
    {[2,4,6].map(f => <Group key={f}>
      <Path d={'M195,'+gy(f)+'H324'} stroke={guide} strokeWidth={1.2}/>
      <LabText x={184} y={gy(f)+5} text={String(f)} quiet size={15}/>
    </Group>)}
    {[0,4,8,12].map(cm => <Group key={cm}>
      <Path d={'M'+gx(cm)+',62V171'} stroke={guide} strokeWidth={1.2}/>
      <LabText x={gx(cm)} y={193} text={String(cm)} quiet size={15}/>
    </Group>)}
    <Path d="M195 57V171H330" stroke={p.draw} strokeWidth={2} fill="none" />
    {target !== undefined && <Line x1={gx(target)} x2={gx(target)} y1={58} y2={171}
      stroke={aligned?trace:bronze} strokeWidth={2} strokeDasharray={aligned?undefined:'5 4'} />}
    {n.load>0 && <Group>
      <Path d={'M195,'+y+'H'+x+'V171'} stroke={trace} strokeWidth={1.6} strokeDasharray="4 3" fill="none" />
      <Line x1={195} y1={171} x2={x} y2={y} stroke={trace} strokeWidth={4} />
    </Group>}
    <Circle cx={x} cy={y} r={8} fill={leaf.inner} stroke={trace} strokeWidth={2} />
    <Circle cx={x} cy={y} r={3.5} fill={p.ink} />
    <LabText x={326} y={219} text="Δx / cm" quiet anchor="end" />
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
