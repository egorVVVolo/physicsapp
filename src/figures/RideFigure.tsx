import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { dragForce } from '@/physics/drag';
import { powerFromForce } from '@/physics/power';
import { fixed, sig } from '@/physics/format';
import type { RideFig } from '@/content/types';
import { Deck, Instrument, Label, useCopper, useEnergyClip, Vector, type Clip } from './energy-kit';

export const RIDE_VB = { w: 340, h: 230 };
export const rideSpeed = (fig: RideFig, live?: number) => live ?? fig.v;
export const ridePlays = (fig: RideFig) => fig.v > 0;
const speedText = (v: number) => `${fixed(v, v < 10 ? 1 : 0)} m s⁻¹`;

export function rideParams(fig: RideFig, live?: number): string {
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
  const D = dragForce(fig.k, v), force = D * 2.15;
  const drawPower = fig.power === 'shown' || compact;
  const distance = v * t, length = 17 * v;
  const frame = compact ? 'translate(-11 2) scale(0.61)' : 'translate(0 0)';
  return <G>
    <G transform={frame}>
      <Deck y={153} width={compact ? 340 : 326} travel={distance * 31 / 0.35} />
      <Cyclist distance={distance} />
      <Path d={`M142 62H${145 - force}M103 153H${108 + force}`} stroke={p.paper} strokeWidth={6} />
      <Vector x={145} y={62} dx={-force} force />
      <Vector x={105} y={153} dx={force} force />
      {!compact && <>
        <Label x={10} y={24} anchor="start" color={p.forceText} size={16}>Drag</Label>
        <Label x={10} y={48} anchor="start" color={p.forceText} strong size={18}>{`${fixed(D, 1)} N`}</Label>
        <Label x={331} y={115} color={p.forceText} anchor="end" size={16}>Drive</Label>
        <Label x={331} y={140} color={p.forceText} anchor="end" strong size={18}>{`${fixed(D, 1)} N`}</Label>
        <Vector x={244} y={59} dx={v * 5.85} />
      </>}
    </G>
    <Label x={328} y={compact ? 31 : 42} size={compact ? 18 : 20} anchor="end" strong>{speedText(v)}</Label>
    {compact && <Label x={328} y={58} size={16} color={p.forceText} anchor="end">{`Drag  ${fixed(D, 1)} N`}</Label>}
    {!compact && fig.perSecond && <>
      <Path d={`M18 215H${18 + length}`} stroke={p.drawFillDark} strokeWidth={4} />
      <Path d={`M18 215H${18 + 17 * distance}`} stroke={c.face} strokeWidth={4} />
      <Path d={`M18 201V224M${18 + length} 201V224`} stroke={p.label} strokeWidth={2.4} />
      <Circle cx={18 + 17 * distance} cy={215} r={5} fill={c.face} />
      <Label x={17} y={190} anchor="start" size={16}>{`${fixed(v, 1)} m in 1 s`}</Label>
      <Label x={329} y={220} anchor="end" size={17}>{`${fixed(t, 2)} s`}</Label>
    </>}
    {(drawPower || fig.power) && <Label x={327} y={compact ? 89 : fig.perSecond ? 190 : 208}
      anchor="end" color={c.text} size={compact || fig.perSecond ? 19 : 23} strong>
      {drawPower ? `${sig(powerFromForce(D, v))} ${fig.perSecond ? 'J' : 'W'}` : fig.perSecond ? 'Work ?' : 'P = ?'}
    </Label>}
    {!compact && !fig.perSecond && !fig.power &&
      <Label x={170} y={205} color={p.label} size={18}>Equal forces, steady speed</Label>}
  </G>;
}

export function RideFigure({ fig, live, ...clip }: { fig: RideFig; live?: number } & Clip) {
  const { p } = useCopper();
  const v = rideSpeed(fig, live);
  const t = useEnergyClip(clip, 1, v);
  const compact = fig.compare !== undefined;
  const speeds = compact ? [v, fig.compare!] : [v];
  const summary = speeds.map(speed => {
    const D = dragForce(fig.k, speed);
    return `Steady speed ${speedText(speed)}. Drag to the left and drive to the right, each ${fixed(D, 1)} N.`
      + (fig.perSecond ? ` In a second the rider travels ${fixed(speed, 1)} m.` : '')
      + (fig.power === 'shown' || compact ? ` Power against drag ${sig(powerFromForce(D, speed))} W.` : '');
  }).join(' ');
  return <Instrument label={summary}>
    {compact && <Path d="M10 112H330" stroke={p.paperLine} strokeWidth={1.5} />}
    {speeds.map((speed, i) => <G key={i} transform={`translate(0 ${i * 120})`}>
      <Lane fig={fig} v={speed} t={t} compact={compact} />
    </G>)}
  </Instrument>;
}
