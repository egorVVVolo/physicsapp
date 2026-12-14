import { Ellipse, G, Path, Rect } from 'react-native-svg';
import { kineticEnergy, potentialChange } from '@/physics/energy';
import { fixed, sig } from '@/physics/format';
import type { HeightFig, KineticFig } from '@/content/types';
import type { DrawClock } from './anim';
import { barrierReading, squareGuides, testCarCap } from './energy-layout';
import { Car, Datum, Deck, Instrument, Label, useCopper, useEnergyClip, Vector, Wheel, type Clip } from './energy-kit';

export const KINETIC_VB = { w: 340, h: 230 };
export const HEIGHT_VB = { w: 340, h: 230 };

export const kineticSpeed = (fig: KineticFig, live?: number) => live ?? fig.v;
export const kineticPlays = (fig: KineticFig, live?: number) => kineticSpeed(fig, live) > 0;
export const heightNow = (fig: HeightFig, live?: number) => live ?? fig.h;
const kJ = (joules: number) => `${sig(joules / 1000)} kJ`;
const vText = (speed: number) => `${fixed(speed, Number.isInteger(speed) ? 0 : 1)} m s⁻¹`;

export function kineticParams(fig: KineticFig, live?: number) {
  const cap = testCarCap(fig);
  if (cap !== undefined) return `${fig.m} kg · dashed limit: ${cap / 1000} kJ`;
  return live !== undefined ? `${fig.m} kg · level track` : `${fig.m} kg · no resistance`;
}

export function heightParams(fig: HeightFig): string {
  return fig.match !== undefined ? `${fig.m} kg · compare with ${vText(fig.match)}` : `${fig.m} kg · vertical lift`;
}

// A pinned square preserves the reference area. On the barrier rig its
// outline is the capacity, and only the overshooting strips change colour.
function SpeedSquare({ fig, v, pinned, trial }: {
  fig: KineticFig; v: number; pinned: boolean; trial?: ReturnType<typeof barrierReading>;
}) {
  const { p, c } = useCopper();
  const previous = trial?.limitSpeed ?? fig.stages?.[0] ?? fig.v, cell = 11.6, gridSide = 10 * cell;
  const outline = previous * cell / 2;
  const guide = squareGuides(previous, v, !!trial) * cell / 2;
  const side = v * cell / 2, original = Math.min(previous, v) * cell / 2;
  const total = kineticEnergy(fig.m, v), before = kineticEnergy(fig.m, previous);
  let grid = '';
  for (let i = 1; i < 10; i++) grid += `M${i * cell} 0v${-gridSide}M0 ${-i * cell}h${gridSide}`;
  return <G>
    <G transform="translate(17 220)">
      <Rect y={-gridSide} width={gridSide} height={gridSide} fill={p.drawFill} />
      {side > 0 && <>
        <Rect y={-side} width={side} height={side} fill={trial?.over ? p.badText : c.inner} />
        <Rect y={-original} width={original} height={original} fill={c.face} />
      </>}
      <Path d={grid} stroke={p.paper} strokeWidth={1} strokeOpacity={0.85} />
      <Rect y={-gridSide} width={gridSide} height={gridSide} stroke={p.label} strokeWidth={1.5} fill="none" />
      {side > 0 && <Rect y={-side} width={side} height={side} stroke={c.text} strokeWidth={2} fill="none" />}
      {pinned && <Path d={`M0 ${-outline}H${guide}M${outline} 0V${-guide}`} stroke={p.ink}
        strokeDasharray="4 3" strokeWidth={2} fill="none" />}
    </G>
    <Label x={151} y={121} anchor="start" color={p.label} size={16}>Kinetic energy</Label>
    <Datum x={151} y={159} anchor="start" color={c.text} size={32}>{kJ(total)}</Datum>
    {fig.stages ? <>
      <Label x={151} y={185} anchor="start" size={18}>{`First  ${kJ(before)}`}</Label>
      <Datum x={151} y={222} anchor="start" size={23}>{`Added  ${kJ(total - before)}`}</Datum>
    </> : <>
      {trial ? <Label x={151} y={186} anchor="start" size={19} strong color={trial.over ? p.badText : p.okText}>{trial.status}</Label>
        : <Label x={154} y={186} anchor="start" size={16}>{pinned
        ? `Start (dashed)  ${kJ(before)}`
        : `v² = ${fixed(v * v, Number.isInteger(v * v) ? 0 : 2)} m² s⁻²`}</Label>}
      <Label x={154} y={210} anchor="start" color={p.label} size={15}>{`1 cell = ${kineticEnergy(fig.m, 2)} J`}</Label>
    </>}
  </G>;
}

export function KineticFigure({ fig, live, ...clip }: { fig: KineticFig; live?: number } & Clip) {
  const { p, c } = useCopper();
  const target = kineticSpeed(fig, live);
  const cap = testCarCap(fig);
  const accelerate = fig.play && live === undefined;
  const duration = target === 0 ? 0 : accelerate ? target / 5 : 2;
  const time = useEnergyClip(clip, duration, target);
  const v = accelerate ? Math.min(target, time * 5) : target;
  const distance = (accelerate ? 0.5 : 1) * v * time;
  const square = fig.square === 'shown';
  const big = !square;
  const scale = big ? 1.8 : 1.33, x = big ? 170 : 103, y = big ? 168 : 93;
  const shown = square || fig.energy === 'shown';
  const pinned = square && live !== undefined;
  const trial = pinned && cap !== undefined ? barrierReading(fig.m, target, cap) : undefined;
  const description = `A ${fig.m} kg car on level ground. ${accelerate ? 'From rest through 10 to ' : ''}${vText(target)}.`
    + (shown ? ` Kinetic energy ${kJ(kineticEnergy(fig.m, target))}.` : '')
    + (cap !== undefined ? ` Barrier limit ${kJ(cap)}.` : '')
    + (square ? ` Square side ${target} on a grid from 0 to 20 metres per second. Each cell represents ${kineticEnergy(fig.m, 2)} joules.` : '')
    + (trial ? ` The dashed square marks the barrier limit. ${trial.status}.`
      : pinned ? ` The dashed square marks the starting speed ${vText(fig.v)} and energy ${kJ(kineticEnergy(fig.m, fig.v))}.` : '')
    + (square && fig.stages ? ` First stage ${kJ(kineticEnergy(fig.m, fig.stages[0]))}; additional work ${kJ(kineticEnergy(fig.m, target) - kineticEnergy(fig.m, fig.stages[0]))}.` : '');
  return <Instrument label={description}>
    <Deck y={y} travel={distance * 14} />
    <Car x={x} y={y} scale={scale} turn={distance * 14 / (13 * scale) * 180 / Math.PI} />
    <Vector x={big ? 76 : 207} y={big ? 57 : 71} dx={v * (big ? 9.4 : 6.1)} />
    <Datum x={big ? 170 : 269} y={big ? 36 : 47} size={big ? 32 : 27}>{vText(Number(v.toFixed(1)))}</Datum>
    {square ? <SpeedSquare fig={fig} v={v} pinned={pinned} trial={trial} /> : accelerate ? <>
      <Rect x={34} y={188} width={272} height={6} rx={3} fill={p.drawFillDark} />
      {v > 0 && <Rect x={34} y={188} width={272 * v / target} height={6} rx={3} fill={c.face} />}
      {[0, 10, 20].map(mark => <G key={mark}>
        <Path d={`M${34 + 13.6 * mark} 183v16`} stroke={p.label} strokeWidth={2} />
        <Label x={34 + 13.6 * mark} y={220} size={16}>{mark}</Label>
      </G>)}
    </> : fig.energy || fig.stages ?
      <Datum x={170} y={218} color={c.text} size={fig.stages ? 26 : 29}>{fig.stages
        ? `${fig.stages[0]} → ${fig.stages[1]} m s⁻¹   Work ?`
        : fig.energy === 'shown' ? `Ek = ${kJ(kineticEnergy(fig.m, v))}` : 'Ek = ?'}</Datum>
      : <Label x={170} y={211} color={p.label}>End of the first stage</Label>}
  </Instrument>;
}

export function HeightFigure({ fig, live }: { fig: HeightFig; live?: number; clock?: DrawClock }) {
  const { p, m, c } = useCopper();
  const h = heightNow(fig, live);
  const potential = potentialChange(fig.m, h);
  const compare = fig.match === undefined ? undefined : kineticEnergy(fig.m, fig.match);
  const limit = potentialChange(fig.m, 25);
  const base = 193, height = h * 4.36, carriage = base - height;
  const bars = compare === undefined ? [{ x: 254, label: 'GPE', value: potential, shade: c.face }]
    : [{ x: 225, label: 'GPE', value: potential, shade: c.face }, { x: 301, label: 'KE', value: compare, shade: m.clothB }];
  return <Instrument label={`The ${fig.m} kg car is ${fixed(h, 1)} m above the road. GPE gained: ${kJ(potential)}.`
    + (compare === undefined ? '' : ` At ${vText(fig.match!)} its kinetic energy is ${kJ(compare)}. Both bars have the same energy scale.`)}>
    <Path d="M21 193V16H166" stroke={m.metalSide} strokeWidth={10} strokeLinecap="round" fill="none" />
    <Path d="M21 190V14H163" stroke={m.metal} strokeWidth={4} fill="none" />
    <Path d="M25 67L71 21" stroke={m.metalSide} strokeWidth={4} />
    <Wheel x={113} y={16} r={13} turn={height * 3} />
    <Path d={`M113 28V${carriage - 60}l-39 49M113 ${carriage - 60}l39 49`} stroke={p.label} strokeWidth={2} fill="none" />
    <Deck y={base} width={181} />
    <Ellipse cx={115} cy={base} rx={56} ry={4} opacity={0.06 + 0.14 * (1 - h / 25)} fill={p.ink} />
    <Car x={111} y={carriage} scale={0.96} />
    <Path d={`M50 ${carriage}H176`} stroke={c.lip} strokeWidth={4.5} strokeLinecap="round" />
    {[0, 5, 10, 15, 20, 25].map(mark =>
      <Path key={mark} d={`M14 ${base - mark * 4.36}H29`} stroke={p.label} strokeWidth={1.6} />)}
    <Path d={`M5 ${carriage}H49`} stroke={c.face} strokeWidth={3} />
    <Datum x={94} y={223} size={23}>{`h = ${fixed(h, 1)} m`}</Datum>
    {bars.map(bar => {
      const shown = 132 * bar.value / limit;
      return <G key={bar.label}>
        <Label x={bar.x} y={18} size={16} color={p.label}>{bar.label}</Label>
        <Datum x={bar.x} y={53} size={25} color={bar.label === 'GPE' ? c.text : p.ink}>{compare === undefined ? kJ(bar.value) : sig(bar.value / 1000)}</Datum>
        <Rect x={bar.x - 22} y={61} width={44} height={132} rx={4} fill={p.drawFill} />
        {shown > 0 && <Rect x={bar.x - 22} y={193 - shown} width={44} height={shown} fill={bar.shade} />}
      </G>;
    })}
    {compare !== undefined && <Path d={`M193 ${193 - 132 * compare / limit}H325`} stroke={p.ink} strokeDasharray="5 4" strokeWidth={1.6} />}
    <Path d="M194 193H329" stroke={p.label} strokeWidth={1.6} />
    {compare !== undefined && <Label x={261} y={220} color={p.label} size={15}>Same scale · kJ</Label>}
  </Instrument>;
}
