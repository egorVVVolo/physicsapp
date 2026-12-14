import { Ellipse, G, Path, Rect } from 'react-native-svg';
import { kineticEnergy, potentialChange } from '@/physics/energy';
import { fixed, sig } from '@/physics/format';
import type { HeightFig, KineticFig } from '@/content/types';
import type { DrawClock } from './anim';
import { Car, Deck, Instrument, Label, useCopper, useEnergyClip, Vector, Wheel, type Clip } from './energy-kit';

export const KINETIC_VB = { w: 340, h: 230 };
export const HEIGHT_VB = { w: 340, h: 230 };

export const kineticSpeed = (fig: KineticFig, live?: number) => live ?? fig.v;
export const kineticPlays = (fig: KineticFig, live?: number) => kineticSpeed(fig, live) > 0;
export const heightNow = (fig: HeightFig, live?: number) => live ?? fig.h;
const kJ = (joules: number) => `${sig(joules / 1000)} kJ`;
const vText = (speed: number) => `${fixed(speed, Number.isInteger(speed) ? 0 : 1)} m s⁻¹`;

export function kineticParams(fig: KineticFig, live?: number) {
  return live !== undefined ? `${fig.m} kg · level track` : `${fig.m} kg · no resistance`;
}

export function heightParams(fig: HeightFig): string {
  return fig.match !== undefined ? `${fig.m} kg · compare with ${vText(fig.match)}` : `${fig.m} kg · vertical lift`;
}

// Each 2 m/s grid interval adds a strip on both sides. A pinned square
// preserves the reference area even when the learner turns the speed down.
function SpeedSquare({ fig, v, pinned }: { fig: KineticFig; v: number; pinned: boolean }) {
  const { p, c } = useCopper();
  const previous = fig.stages?.[0] ?? fig.v, cell = 10.4;
  const outline = previous * cell / 2;
  const side = v * cell / 2, original = Math.min(previous, v) * cell / 2;
  const total = kineticEnergy(fig.m, v), before = kineticEnergy(fig.m, previous);
  let grid = '';
  for (let i = 1; i < 10; i++) grid += `M${i * cell} 0v-104M0 ${-i * cell}h104`;
  return <G>
    <G transform="translate(24 217)">
      <Rect y={-104} width={104} height={104} fill={p.drawFill} />
      {side > 0 && <>
        <Rect y={-side} width={side} height={side} fill={c.inner} />
        <Rect y={-original} width={original} height={original} fill={c.face} />
      </>}
      <Path d={grid} stroke={p.paper} strokeWidth={1} strokeOpacity={0.85} />
      {pinned && <Path d={`M0 ${-outline}H${outline}V0`} stroke={p.ink}
        strokeDasharray="4 3" strokeWidth={2} fill="none" />}
      <Rect y={-104} width={104} height={104} stroke={p.label} strokeWidth={1.5} fill="none" />
      {side > 0 && <Rect y={-side} width={side} height={side} stroke={c.text} strokeWidth={2} fill="none" />}
    </G>
    <Label x={154} y={128} anchor="start" color={p.label} size={16}>Kinetic energy</Label>
    <Label x={154} y={158} anchor="start" color={c.text} size={25} strong>{kJ(total)}</Label>
    {fig.stages ? <>
      <Label x={154} y={185} anchor="start" size={16}>{`First stage   ${kJ(before)}`}</Label>
      <Label x={154} y={209} anchor="start" size={16}>{`Added   ${kJ(total - before)}`}</Label>
    </> : <>
      <Label x={154} y={186} anchor="start" size={16}>{pinned
        ? `Start (dashed)  ${kJ(before)}`
        : `v² = ${fixed(v * v, Number.isInteger(v * v) ? 0 : 2)} m² s⁻²`}</Label>
      <Label x={154} y={210} anchor="start" color={p.label} size={15}>{`1 cell = ${kineticEnergy(fig.m, 2)} J`}</Label>
    </>}
  </G>;
}

export function KineticFigure({ fig, live, ...clip }: { fig: KineticFig; live?: number } & Clip) {
  const { p, c } = useCopper();
  const target = kineticSpeed(fig, live);
  const accelerate = fig.play && live === undefined;
  const duration = target === 0 ? 0 : accelerate ? target / 5 : 2;
  const time = useEnergyClip(clip, duration, target);
  const v = accelerate ? Math.min(target, time * 5) : target;
  const distance = (accelerate ? 0.5 : 1) * v * time;
  const square = fig.square === 'shown';
  const big = !square;
  const scale = big ? 1.52 : 1.08, x = big ? 157 : 98, y = big ? 166 : 89;
  const shown = square || fig.energy === 'shown';
  const pinned = square && live !== undefined;
  const description = `A ${fig.m} kg car on level ground. ${accelerate ? 'From rest through 10 to ' : ''}${vText(target)}.`
    + (shown ? ` Kinetic energy ${kJ(kineticEnergy(fig.m, target))}.` : '')
    + (square ? ` Square side ${target} on a grid from 0 to 20 metres per second. Each cell represents ${kineticEnergy(fig.m, 2)} joules.` : '')
    + (pinned ? ` The dashed square marks the starting speed ${vText(fig.v)} and energy ${kJ(kineticEnergy(fig.m, fig.v))}.` : '')
    + (square && fig.stages ? ` First stage ${kJ(kineticEnergy(fig.m, fig.stages[0]))}; additional work ${kJ(kineticEnergy(fig.m, target) - kineticEnergy(fig.m, fig.stages[0]))}.` : '');
  return <Instrument label={description}>
    <Deck y={y} travel={distance * 14} />
    <Car x={x} y={y} scale={scale} turn={distance * 14 / (13 * scale) * 180 / Math.PI} />
    <Vector x={big ? 90 : 196} y={big ? 61 : 65} dx={v * (big ? 8 : 6)} />
    <Label x={big ? 170 : 255} y={big ? 39 : 44} size={big ? 26 : 20} strong>{vText(Number(v.toFixed(1)))}</Label>
    {square ? <SpeedSquare fig={fig} v={v} pinned={pinned} /> : accelerate ? <>
      <Rect x={34} y={188} width={272} height={6} rx={3} fill={p.drawFillDark} />
      {v > 0 && <Rect x={34} y={188} width={272 * v / target} height={6} rx={3} fill={c.face} />}
      {[0, 10, 20].map(mark => <G key={mark}>
        <Path d={`M${34 + 13.6 * mark} 183v16`} stroke={p.label} strokeWidth={2} />
        <Label x={34 + 13.6 * mark} y={220} size={16}>{mark}</Label>
      </G>)}
    </> : fig.energy || fig.stages ?
      <Label x={170} y={212} color={c.text} size={20} strong>{fig.stages
        ? `${fig.stages[0]} → ${fig.stages[1]} m s⁻¹    Work ?`
        : fig.energy === 'shown' ? `Ek = ${kJ(kineticEnergy(fig.m, v))}` : 'Ek = ?'}</Label>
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
    <Car x={113} y={carriage} scale={0.88} />
    <Path d={`M50 ${carriage}H176`} stroke={c.lip} strokeWidth={4.5} strokeLinecap="round" />
    {[0, 5, 10, 15, 20, 25].map(mark =>
      <Path key={mark} d={`M14 ${base - mark * 4.36}H29`} stroke={p.label} strokeWidth={1.6} />)}
    <Path d={`M5 ${carriage}H49`} stroke={c.face} strokeWidth={3} />
    <Label x={95} y={222} strong size={19}>{`h = ${fixed(h, 1)} m`}</Label>
    {bars.map(bar => {
      const shown = 132 * bar.value / limit;
      return <G key={bar.label}>
        <Label x={bar.x} y={24} size={16} color={p.label}>{bar.label}</Label>
        <Label x={bar.x} y={47} size={17} strong>{kJ(bar.value)}</Label>
        <Rect x={bar.x - 19} y={61} width={38} height={132} rx={4} fill={p.drawFill} />
        {shown > 0 && <Rect x={bar.x - 19} y={193 - shown} width={38} height={shown} fill={bar.shade} />}
      </G>;
    })}
    {compare !== undefined && <Path d={`M193 ${193 - 132 * compare / limit}H325`} stroke={p.ink} strokeDasharray="5 4" strokeWidth={1.6} />}
    <Path d="M194 193H329" stroke={p.label} strokeWidth={1.6} />
    <Label x={261} y={220} color={p.label} size={15}>Energy in kJ</Label>
  </Instrument>;
}
