// FIG: a spring hanging from a clamp stand beside a cm ruler (src/physics/springs), Hooke's law.
// One spring, or two side by side: the whole spring and one half cut from the same spring. A weight hangs on each,
// or waits on the bench under it; once it is hung, the spring stretches and the weight bobs and settles by the model
// (a damped load on a spring, bobStep), never by eye. A dashed line marks where the end was with no load.
// On the right: the readings (one column per spring), the halves (a paint mark on the middle coil, read on the ruler
// with no load and loaded), or a force–extension graph traced by the explore's point (the slider = the load).
// `view: 'lines'`: only a large force–extension graph, one line per stiffness; the letters at the line ends are tap targets.
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Circle, G as Group, Line, Path, Rect } from 'react-native-svg';
import { fixed } from '@/physics/format';
import { bobOmega, bobStep, type Bob } from '@/physics/springs';
import type { SpringFig, SpringHang } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/parts';
import { STILL, useFrame, type DrawClock } from './anim';
import { DrawnFade, ForceArrow, Hatch, MonoLabel } from './draw';
import type { TapProps, TapTarget } from './Sheet';
import { stage, TapBoxes } from './kit';
import { instrumentLabel, springColumns, stand } from './materials-readings';

export const SPRING_VB = { w: 340, h: 230 };

const PEN = { ground: [0, 0.25], stand: [0.1, 0.45], springs: [0.35, 0.7], labels: [0.65, 0.98] } as const;
const BENCH = stand.bench;
const BAR = 24; // the stand's arm
const TOP = stand.top; // the top of every spring
const K = stand.cm; // viewBox units per cm
const COILS = 14; // coils in the whole spring
const BLOCK = { w: 56, h: stand.weightHeight, hook: stand.hook }; // wide enough for its load written on it
const KF = 10; // viewBox units per newton (T and W)
const PX = 194; // the panel's left edge
const PR = 334; // … and right edge

const Y = (cm: number) => TOP + cm * K;
/** "NO LOAD" → "No load": no capitals on a style-3 sheet. */
const title = (name: string) => name.charAt(0) + name.slice(1).toLowerCase();

export function springParams(fig: SpringFig): string {
  if (fig.view === 'lines') return 'force against extension';
  const whole = fig.springs.some((s) => s.part !== 1);
  return `${whole ? 'whole unloaded' : 'no load'}: ${fixed(fig.L0 * 100, 1)} cm`;
}

type Reading = ReturnType<typeof springColumns>[number];
const rowLabels = { load: 'Load / N', length: 'Length / cm', ext: 'Δx / cm', k: 'k (N m⁻¹)' };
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
  const { palette: p, soft } = useTheme();
  const nums = springColumns(fig, live);
  const xs = useBobs(
    nums.map((n) => n.rest),
    nums.map((n) => bobOmega(n.k, Math.max(0.5, n.load))),
    playing && !clock.on,
  );
  const lanes = fig.springs.length === 1 ? [120] : [94, 156];
  const ticks: string[] = [];
  for (let cm = 0; cm <= 22; cm++) ticks.push(`M62,${Y(cm)} h${cm % 5 === 0 ? -5 : -3}`);
  const armEnd = lanes[lanes.length - 1] + 16;

  return (
    <Group {...instrumentLabel(Platform.OS, springSummary(fig, nums))}>
      {stage(clock, PEN.ground, <Hatch x1={8} x2={186} y={BENCH} color={p.draw} clock={clock} from={PEN.ground[0]} to={PEN.ground[1]} />)}

      {stage(clock, 
        PEN.stand,
        <Group>
          {/* the stand: a base, a rod and an arm; the ruler hangs from the arm with its 0 at the springs' tops */}
          <Rect x={8} y={BENCH - 6} width={40} height={6} rx={2} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.thin} />
          <Line x1={18} y1={BENCH - 6} x2={18} y2={4} stroke={p.draw} strokeWidth={stroke.force} />
          <Rect x={13} y={BAR - 5} width={10} height={10} rx={2} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.thin} />
          <Line x1={23} y1={BAR} x2={armEnd} y2={BAR} stroke={p.draw} strokeWidth={stroke.force} />
          <Rect x={28} y={TOP - 11} width={34} height={22 * K + 16} fill={p.paper} stroke={p.draw} strokeWidth={stroke.thin} />
          <Path d={ticks.join(' ')} stroke={p.label} strokeWidth={stroke.hair} />
          {[0, 5, 10, 15, 20].map((cm) => (
            <MonoLabel key={cm} x={42} y={Y(cm) + 5} text={`${cm}`} color={p.label} size={14} />
          ))}
          <MonoLabel x={45} y={Y(22) + 24} text="cm" color={p.label} size={14} />
        </Group>,
      )}

      {stage(clock, 
        PEN.springs,
        <Group>
          {fig.springs.map((s, i) => (
            <OneSpring key={i} tone={i === 0 ? 'A' : 'B'} s={s} cx={lanes[i]} n={nums[i]} x={nums[i].hung ? (xs[i] ?? nums[i].rest) : 0} pair={lanes.length > 1} />
          ))}
        </Group>,
      )}

      {stage(clock, PEN.labels, <Panel fig={fig} nums={nums} />)}
    </Group>
  );
}

/** A spring from the arm, its coils stretched to its length now, and its weight (hung, or on the bench under it). */
function OneSpring({ s, cx, n, x, pair, tone }: { tone: 'A' | 'B'; s: SpringHang; cx: number; n: Reading; x: number; pair: boolean }) {
  const { palette: p, soft } = useTheme();
  const L = (n.L0 + x) * 100; // cm, now
  const bottom = Y(L);
  const coils = Math.max(2, Math.round(COILS * s.part));
  const lead = 3;
  const pitch = (bottom - TOP - 2 * lead) / coils;
  const front: string[] = [];
  const back: string[] = [];
  for (let c = 0; c < coils; c++) {
    const y0 = TOP + lead + c * pitch;
    front.push(`M${cx - 7},${y0} L${cx + 7},${y0 + pitch / 2}`);
    back.push(`M${cx + 7},${y0 + pitch / 2} L${cx - 7},${y0 + pitch}`);
  }
  const showBlock = n.weight > 0;
  const blockTop = n.hung ? bottom + BLOCK.hook : BENCH - BLOCK.h;
  const markY = Y(n.L0 * 50 + x * 50); // the middle coil: half the spring, half the extension
  const naturalEnd = Y(n.L0 * 100);
  const naturalMark = Y(n.L0 * 50);
  const loadText = `${fixed(n.weight, 1)} N`;
  const pullShown = s.pull === 'shown';
  const W = n.load;
  return (
    <Group>
      {/* where the end (and the mark) were with no load */}
      {(n.hung || x > 0.001) && <Line x1={cx - 15} y1={naturalEnd} x2={cx + 15} y2={naturalEnd} stroke={p.label} strokeWidth={stroke.thin} strokeDasharray="3 3" />}
      {s.mark && <Line x1={cx - 15} y1={naturalMark} x2={cx + 15} y2={naturalMark} stroke={p.label} strokeWidth={stroke.thin} strokeDasharray="3 3" />}
      <Line x1={cx} y1={BAR} x2={cx} y2={TOP + lead} stroke={p.draw} strokeWidth={stroke.body} />
      <Path d={back.join(' ')} stroke={p.label} strokeWidth={stroke.thin} opacity={0.7} />
      <Path d={front.join(' ')} stroke={p.draw} strokeWidth={stroke.body} strokeLinecap="round" />
      <Line x1={cx} y1={bottom - lead} x2={cx} y2={bottom} stroke={p.draw} strokeWidth={stroke.body} />
      <Circle cx={cx} cy={bottom + 2} r={2.2} fill="none" stroke={p.draw} strokeWidth={stroke.thin} />
      {s.mark && (
        <Group>
          <Rect x={cx - 9} y={markY - 2} width={18} height={4} rx={1} fill={p.ink} />
          <MonoLabel x={cx - 13} y={markY + 5} text="mark" color={p.ink} size={14} anchor="end" />
        </Group>
      )}
      {showBlock && (
        <Group>
          {!n.hung && <MonoLabel x={cx - 8} y={blockTop - 7} text="On bench" color={p.label} size={14} />}
          {n.hung && <Line x1={cx} y1={bottom + 4} x2={cx} y2={blockTop} stroke={p.draw} strokeWidth={stroke.thin} />}
          <Rect x={cx - BLOCK.w / 2} y={blockTop} width={BLOCK.w} height={BLOCK.h} rx={5} fill={soft[tone].fill} stroke={soft[tone].edge} strokeWidth={2} />
          {!(s.pull && n.hung) && <MonoLabel x={cx} y={blockTop + 17} text={loadText} color={p.ink} size={14} />}
        </Group>
      )}
      {s.pull && n.hung && (
        <Group>
          {/* the bottom half and the weight: T from the top half at the mark, W on the weight */}
          {pullShown ? (
            <ForceArrow x1={cx} y1={markY} x2={cx} y2={markY - W * KF} color={p.force} width={3} />
          ) : (
            <ForceArrow x1={cx} y1={markY} x2={cx} y2={markY - 18} color={p.force} width={2} dashed />
          )}
          <Circle cx={cx} cy={markY} r={2.6} fill={p.force} />
          <MonoLabel x={cx + 12} y={markY - (pullShown ? (W * KF) / 2 : 9) + 4} text={pullShown ? `T = ${fixed(W, 1)} N` : 'T ?'} color={p.forceText} size={14} anchor="start" />
          <ForceArrow x1={cx} y1={blockTop + BLOCK.h / 2} x2={cx} y2={blockTop + BLOCK.h / 2 + W * KF} color={p.force} width={3} />
          <MonoLabel x={cx + 12} y={blockTop + BLOCK.h / 2 + (W * KF) / 2 + 12} text={`W = ${fixed(W, 1)} N`} color={p.forceText} size={14} anchor="start" />
        </Group>
      )}
      {pair && <MonoLabel x={cx} y={BAR - 6} text={tone} color={p.ink} size={15} />}
    </Group>
  );
}

/** The numbers on the right: readings, the halves, or the force–extension graph. */
function Panel({ fig, nums }: { fig: SpringFig; nums: Reading[] }) {
  const { palette: p } = useTheme();
  const n = nums[0];
  if (fig.panel === 'graph') return <TraceGraph n={n} />;
  const two = nums.length === 2;
  const halves = fig.panel === 'halves';
  const x = fig.springs[0].pull ? 216 : PX;
  const cols = two ? [225, 302] : [PR];
  const rows = halves ? [
    { label: 'Mark', values: [`${fixed(n.L0 * 50, 1)} → ${fixed((n.L0 + n.rest) * 50, 1)}`] },
    { label: 'End', values: [`${fixed(n.L0 * 100, 1)} → ${n.values.length}`] },
    { label: 'Lower half Δx', values: [fig.ask?.row === 'half' ? '? cm' : `${fixed(n.rest * 50, 1)} cm`] },
  ] : (fig.rows ?? ['load', 'length']).map((id) => ({ label: rowLabels[id], values: nums.map((col) => col.values[id]) }));

  return (
    <Group>
      {two ? fig.springs.map((s, i) => (
        <Group key={i}>
          <MonoLabel x={cols[i]} y={18} text={i === 0 ? 'A' : 'B'} color={p.ink} size={15} />
          <MonoLabel x={cols[i]} y={41} text={title(s.name)} color={p.label} size={14} />
        </Group>
      )) : halves ? (
        <Group>
          <MonoLabel x={x} y={18} text="Ruler / cm" color={p.ink} size={15} anchor="start" />
          <MonoLabel x={PR} y={41} text={`0 → ${n.values.load} N`} color={p.label} size={14} anchor="end" />
        </Group>
      ) : (
        <MonoLabel x={x} y={41} text={n.hung ? 'At rest' : 'Before loading'} color={p.ink} size={15} anchor="start" />
      )}
      {rows.map(({ label, values }, i) => {
        const y = 69 + i * 54;
        return (
          <Group key={label}>
            <MonoLabel x={x} y={y} text={label} color={p.label} size={14} anchor="start" />
            {values.map((v, j) => (
              <MonoLabel key={j} x={cols[j]} y={y + 23} text={v} color={p.ink} size={15} anchor={two ? 'middle' : 'end'} />
            ))}
            <Line x1={x} y1={y + 30} x2={PR} y2={y + 30} stroke={p.paperLine} strokeWidth={stroke.hair} />
          </Group>
        );
      })}
    </Group>
  );
}

/** The explore's graph: force up, extension along; the point at the load now, the line traced from the origin. */
function TraceGraph({ n }: { n: Reading }) {
  const { palette: p, soft } = useTheme();
  const box = { x1: 206, x2: 324, y1: 60, y2: 173 };
  const fMax = 6;
  const xMax = (fMax / n.k) * 100; // cm at the top of the force axis
  const gx = (cm: number) => box.x1 + (cm / xMax) * (box.x2 - box.x1);
  const gy = (F: number) => box.y2 - (F / fMax) * (box.y2 - box.y1);
  const F = n.load;
  const ext = n.rest * 100;
  const grid: string[] = [];
  for (let f = 1; f <= fMax; f++) grid.push(`M${box.x1},${gy(f)} H${box.x2}`);
  for (let c = 2; c <= xMax + 0.01; c += 2) grid.push(`M${gx(c)},${box.y1} V${box.y2}`);
  return (
    <Group>
      <MonoLabel x={PR} y={18} text={`At rest: Δx ${n.values.ext} cm`} color={p.ink} size={14} anchor="end" />
      <Path d={grid.join(' ')} stroke={p.paperLine} strokeWidth={stroke.hair} />
      <Path d={`M${box.x1},${box.y1 - 6} V${box.y2} H${box.x2 + 4}`} stroke={p.draw} strokeWidth={stroke.thin} fill="none" />
      {[2, 4, 6].map((f) => (
        <MonoLabel key={f} x={box.x1 - 5} y={gy(f) + 3} text={`${f}`} color={p.label} size={14} anchor="end" />
      ))}
      {[0, 4, 8, 12].filter((c) => c <= xMax + 0.01).map((c) => (
        <MonoLabel key={c} x={gx(c)} y={box.y2 + 21} text={`${c}`} color={p.label} size={14} />
      ))}
      <MonoLabel x={box.x1 + 2} y={box.y1 - 15} text="F / N" color={p.label} size={14} anchor="start" />
      <MonoLabel x={box.x2} y={box.y2 + 45} text="Δx / cm" color={p.label} size={14} anchor="end" />
      {F > 0 && <Line x1={gx(0)} y1={gy(0)} x2={gx(ext)} y2={gy(F)} stroke={soft.A.edge} strokeWidth={stroke.force} />}
      <Circle cx={gx(ext)} cy={gy(F)} r={4} fill={p.paper} stroke={p.ink} strokeWidth={stroke.body} />
    </Group>
  );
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
          <MonoLabel key={f} x={LG.x1 - 6} y={ly(f) + 3} text={`${f}`} color={p.label} size={8} anchor="end" />
        ))}
        {[0, 4, 8, 12].map((c) => (
          <MonoLabel key={c} x={lx(c)} y={LG.y2 + 13} text={`${c}`} color={p.label} size={8} />
        ))}
        <MonoLabel x={LG.x1 - 30} y={LG.y1 + 4} text="F / N" color={p.label} size={8} anchor="start" />
        <MonoLabel x={LG.x2} y={LG.y2 + 27} text="Δx / cm" color={p.label} size={8} anchor="end" />
      </DrawnFade>
      {tap && <TapBoxes targets={springTargets(fig)} tap={tap} />}
      <DrawnFade clock={clock} from={0.4} to={0.95}>
        {(fig.lines ?? []).map((l) => {
          const e = lineEnd(l.k);
          return (
            <Group key={l.id}>
              <Line x1={lx(0)} y1={ly(0)} x2={e.ex} y2={e.ey} stroke={soft.A.edge} strokeWidth={stroke.force} />
              <MonoLabel x={e.tx} y={e.ty + 4} text={l.id} color={p.ink} size={12} />
            </Group>
          );
        })}
      </DrawnFade>
    </Group>
  );
}
