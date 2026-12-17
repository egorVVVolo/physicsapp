import { useLayoutEffect } from 'react';
import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { dragForce } from '@/physics/drag';
import { powerFromForce } from '@/physics/power';
import { fixed, sig } from '@/physics/format';
import type { RideFig } from '@/content/types';
import { gateFrame, rideGate } from './energy-layout';
import { Datum, Deck, Instrument, Label, useCopper, useEnergyClip, Vector, type Clip } from './energy-kit';

export const RIDE_VB = { w: 340, h: 230 };
export const rideSpeed = (fig: RideFig, live?: number) => live ?? fig.v;
export const ridePlays = (fig: RideFig) => fig.v > 0;
const speedText = (v: number) => `${fixed(v, v < 10 ? 1 : 0)} m s⁻¹`;

export function rideParams(fig: RideFig, live?: number): string {
  const gate = rideGate(fig);
  if (gate !== undefined) return `Steady speed · gate at ${gate} m`;
  if (fig.compare !== undefined) return 'Steady speed · same rider';
  return fig.perSecond ? 'One second · steady speed' : 'Level road · still air';
}

// Bicycle coordinates use a 0.35 m wheel radius. The translating ground,
// spokes and articulated crank advance by the same measured journey.
function Tyre({ x, roll }: { x: number; roll: number }) {
  const { p, m } = useCopper();
  return <G transform={`translate(${x} 122) rotate(${roll * 180 / Math.PI})`}>
    <Circle r={29} stroke={p.draw} strokeWidth={4} fill="none" />
    <Circle r={26} stroke={m.metalSide} strokeWidth={1.5} fill="none" />
    <Path d="M-25 0H25M0 -25V25M-18 -18L18 18M-18 18L18 -18" stroke={m.metalSide} strokeWidth={1.4} />
    <Circle r={4} fill={p.label} />
    <Path d="M-2 -26H2" stroke={m.wood} strokeWidth={4} />
  </G>;
}

function Cyclist({ distance }: { distance: number }) {
  const { p, m, c } = useCopper();
  const roll = distance / 0.35, crank = roll / 2.6;
  function legs(phase: number, near: boolean) {
    const x = 151 + 14 * Math.cos(crank + phase), y = 116 + 14 * Math.sin(crank + phase);
    const dx = x - 125, dy = y - 64, span = Math.hypot(dx, dy);
    const lift = Math.sqrt(38 ** 2 - (span / 2) ** 2);
    const kx = 125 + dx / 2 + lift * dy / span, ky = 64 + dy / 2 - lift * dx / span;
    return <G>
      <Path d={`M125 64L${kx} ${ky}L${x} ${y - 2}`} stroke={near ? m.trousers : m.metalSide}
        strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Path d={`M151 116L${x} ${y}`} stroke={p.label} strokeWidth={3} />
      <Path d={`M${x - 3} ${y - 2}l14 3`} stroke={p.draw} strokeWidth={6} strokeLinecap="round" />
    </G>;
  }
  return <G>
    <Ellipse cx={160} cy={152} rx={91} ry={3.5} fill={p.ink} opacity={0.12} />
    <Tyre x={105} roll={roll} /><Tyre x={208} roll={roll} />
    {legs(Math.PI, false)}
    <Path d="M105 122L132 81L151 116L105 122M132 81L187 77L151 116M184 68L208 122"
      stroke={c.face} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <Path d="M133 81L127 70M114 70H135M185 68L194 61H206Q211 71 203 73" fill="none" stroke={p.draw} strokeWidth={4.5} strokeLinecap="round" />
    <Circle cx={151} cy={116} r={8} stroke={p.label} strokeWidth={3} fill={p.drawFill} />
    {legs(0, true)}
    <Path d="M124 59Q141 29 167 39" stroke={c.side} strokeWidth={24} strokeLinecap="round" fill="none" />
    <Path d="M120 51Q144 23 169 34L171 45Q149 36 131 59Z" fill={c.face} />
    <Path d="M131 42Q143 29 157 32" stroke={c.inner} strokeWidth={3} strokeLinecap="round" fill="none" />
    <Path d="M163 40L177 61L197 62" stroke={m.skinB} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" fill="none" />
    <Path d="M164 39L171 50" stroke={c.side} strokeWidth={12} strokeLinecap="round" />
    <Circle cx={183} cy={24} r={12} fill={m.skinB} />
    <Path d="M164 24Q170 0 193 12L201 22L182 20L176 27Z" fill={p.draw} />
    <Path d="M175 15L186 14" stroke={p.paper} strokeWidth={2.2} strokeLinecap="round" />
    <Path d="M188 26L195 25" stroke={p.draw} strokeWidth={3} />
  </G>;
}

function Lane({ fig, v, t, compact }: { fig: RideFig; v: number; t: number; compact: boolean }) {
  const { p, c } = useCopper();
  const D = dragForce(fig.k, v), force = D * 2.3, work = powerFromForce(D, v);
  const drawPower = fig.power === 'shown' || compact;
  const gate = rideGate(fig);
  const run = gate === undefined ? undefined : gateFrame(gate, v, t);
  const distance = run?.distance ?? v * t, length = 17 * v;
  const result = run?.result;
  if (compact) return <G>
    <G transform="translate(-12 2) scale(0.66)">
      <Deck y={153} width={340} travel={distance * 31 / 0.35} />
      <Cyclist distance={distance} />
      <Vector x={145} y={62} dx={-force} force />
      <Vector x={105} y={153} dx={force} force />
    </G>
    <Datum x={330} y={28} size={25} anchor="end">{speedText(v)}</Datum>
    <Label x={330} y={57} size={17} color={p.forceText} anchor="end">{`Drag  ${fixed(D, 1)} N`}</Label>
    <Datum x={330} y={93} color={c.text} size={28} anchor="end">{`${sig(work)} W`}</Datum>
  </G>;

  return <G>
    <Deck x={7} y={164} width={326} travel={distance * 31 * 1.12 / 0.35} />
    <G transform="translate(-20 -7) scale(1.12)"><Cyclist distance={distance} /></G>
    <Path d={`M128 63H${143 - force}M103 164H${103 + force}`} stroke={p.paper} strokeWidth={8} />
    <Vector x={143} y={63} dx={-force} force subtle={force < 9} />
    <Vector x={103} y={164} dx={force} force subtle={force < 9} />
    <Label x={10} y={24} anchor="start" color={p.forceText} size={16}>Drag</Label>
    <Datum x={10} y={54} anchor="start" color={p.forceText} size={23}>{`${fixed(D, 1)} N`}</Datum>
    {gate === undefined && <>
      <Label x={330} y={112} color={p.forceText} anchor="end" size={16}>Drive</Label>
      <Datum x={330} y={144} color={p.forceText} anchor="end" size={23}>{`${fixed(D, 1)} N`}</Datum>
    </>}
    <Datum x={329} y={36} size={result ? 24 : 29} anchor="end" color={result === 'At gate' ? p.okText : p.ink}>
      {result ?? speedText(v)}
    </Datum>
    <Vector x={229} y={63} dx={v * 6.85} />
    {fig.perSecond && <>
      <Path d={`M18 219H${18 + length}`} stroke={p.drawFillDark} strokeWidth={5} />
      {gate !== undefined && <G transform={`translate(${18 + 17 * gate} 219)`}>
        <Path d="M0 -31V8" stroke={p.ink} strokeWidth={2.2} />
        <Rect y={-31} width={24} height={16} fill={p.paper} stroke={p.ink} strokeWidth={1} />
        <Path d="M0 -31h8v8H0ZM16 -31h8v8h-8ZM8 -23h8v8H8Z" fill={p.ink} />
      </G>}
      <Path d={`M18 219H${18 + 17 * distance}`} stroke={c.face} strokeWidth={5} />
      <Path d={`M18 209V228M${18 + length} 209V228`} stroke={p.label} strokeWidth={2.4} />
      <Circle cx={18 + 17 * distance} cy={219} r={5} fill={c.face} />
      <Datum x={14} y={199} anchor="start" size={run ? 24 : 22}>{run
        ? `${fixed(run.distance, 1)} m` : `${fixed(v, 1)} m in 1 s`}</Datum>
      {run
        ? <Datum x={329} y={199} anchor="end" size={23}>{`${run.timeText} s`}</Datum>
        : <Label x={329} y={224} anchor="end" size={16}>{`${fixed(t, 2)} s`}</Label>}
    </>}
    {fig.power && <Datum x={328} y={fig.perSecond ? 199 : 219}
      anchor="end" color={c.text} size={fig.perSecond ? 25 : 31}>
      {drawPower ? `${sig(work)} ${fig.perSecond ? 'J' : 'W'}` : fig.perSecond ? 'Work ?' : 'Power ?'}
    </Datum>}
    {!fig.perSecond && !fig.power &&
      <Label x={170} y={213} color={p.label} size={18}>Equal forces, steady speed</Label>}
  </G>;
}

export type GateObservation = {
  sample: number;
  onSettled: (sample: number, settled: boolean) => void;
};

export function RideFigure({ fig, live, gateObservation, ...clip }: {
  fig: RideFig; live?: number; gateObservation?: GateObservation;
} & Clip) {
  const { p } = useCopper();
  const v = rideSpeed(fig, live);
  const t = useEnergyClip(clip, 1, v);
  const settled = t >= 1;
  const sample = gateObservation?.sample;
  const onSettled = gateObservation?.onSettled;
  // Share the exact frame that puts At gate on the figure. Playback and
  // reduced motion still come from the Sheet, not an extra lesson timer.
  useLayoutEffect(() => {
    if (sample !== undefined) onSettled?.(sample, settled);
  }, [sample, onSettled, settled]);
  const compact = fig.compare !== undefined;
  const gate = rideGate(fig);
  const speeds = compact ? [v, fig.compare!] : [v];
  const summary = speeds.map(speed => {
    const D = dragForce(fig.k, speed);
    return `Steady speed ${speedText(speed)}. Drag to the left and drive to the right, each ${fixed(D, 1)} N.`
      + (fig.perSecond && gate === undefined ? ` In a second the rider travels ${fixed(speed, 1)} m.` : '')
      + (gate === undefined ? '' : ` Timing gate at ${gate} metres.`
        + (settled ? ` Travelled ${fixed(speed, 1)} metres in one second. ${gateFrame(gate, speed, 1).result}.`
          : ' The one-second run is not finished.'))
      + (fig.power === 'shown' || compact ? ` Power against drag ${sig(powerFromForce(D, speed))} W.` : '');
  }).join(' ');
  return <Instrument label={summary}>
    {compact && <Path d="M10 112H330" stroke={p.paperLine} strokeWidth={1.5} />}
    {speeds.map((speed, i) => <G key={i} transform={`translate(0 ${i * 120})`}>
      <Lane fig={fig} v={speed} t={t} compact={compact} />
    </G>)}
  </Instrument>;
}
