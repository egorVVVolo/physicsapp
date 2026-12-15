import { G, Path, Rect } from 'react-native-svg';
import { useTween, useTweens } from '@/figures/anim';
import { Datum, Deck, Freight, Label, useCopper, Vector } from '@/figures/energy-kit';
import { fixed } from '@/physics/format';
import type { Evidence } from './comparison';

type Sample<K extends Evidence['kind']> = Extract<Evidence, { kind: K }>;

// Keep the van lip and floor edge fixed. The foot can land between the
// original slider ticks, so the learner can test the actual limiting case.
function Ramp({ trial: t }: { trial: Sample<'ramp'> }) {
  const { p, m } = useCopper();
  const floor = useTween(t.floor, undefined, 140);
  const length = Math.hypot(floor, t.rise);
  const push = t.push * t.length / length;
  const x = 299, y = 124, scale = 68;
  const edge = x - scale * t.edge, foot = x - scale * floor, lip = y - scale * t.rise;
  return <>
    <Deck x={edge} y={y} width={330 - edge} />
    <Path d={`M${x} ${y}V${lip}h31`} fill="none" stroke={m.metalSide} strokeWidth={4} />
    <Path d={`M${edge} 43V137`} stroke={p.muted} strokeWidth={2.5} strokeDasharray="5 4" />
    <G transform={`translate(${foot} ${y}) rotate(${-Math.atan2(t.rise, floor) * 180 / Math.PI})`}>
      <Path d={`M0 0H${scale * length}`} stroke={p.ink} strokeWidth={5} strokeLinecap="round" />
      <Freight x={scale * length * 0.61} y={-3} scale={0.85} />
      <Vector x={scale * length * 0.61 - 33 - push * 0.42} y={-21} dx={push * 0.42} force />
    </G>
    <Datum x={15} y={30} anchor="start" color={p.forceText}>{`Push ${fixed(push, 0)} N`}</Datum>
    <Label x={edge} y={160} size={21}>{`${t.edge} m edge`}</Label>
    <Datum x={326} y={160} anchor="end" size={24}>{`Floor ${fixed(floor, 2)} m`}</Datum>
  </>;
}

function Surfaces({ trial: t }: { trial: Sample<'slide'> }) {
  const { p, c } = useCopper();
  const speeds = useTweens([{ to: t.original, ms: 140 }, { to: t.slick, ms: 140 }]);
  // Both meters share a 0–5 m/s range. Even the small overshoot on the
  // longest slide is visible just beyond the line; no verdict colour.
  const x = (v: number) => 15 + v * 62;
  return <>
    <Label x={x(t.max)} y={24} size={21} strong>{`${t.max} m/s limit`}</Label>
    {speeds.map((speed, i) => <G key={i} transform={`translate(0 ${i * 68 + 33})`}>
      <Label x={15} y={23} size={22} anchor="start">{i ? `Slick, ${t.slickFriction} N` : 'Original'}</Label>
      <Datum x={325} y={23} anchor="end" size={25}>{fixed(speed, 2) + ' m/s'}</Datum>
      <Rect x={15} y={36} width={310} height={17} rx={4} fill={p.line} />
      <Rect x={15} y={36} width={x(speed) - 15} height={17} rx={4} fill={i ? c.face : p.muted} />
      <Path d={`M${x(speed)} 33v23`} stroke={p.ink} strokeWidth={3} />
    </G>)}
    <Path d={`M${x(t.max)} 30V163`} stroke={p.ink} strokeWidth={2} strokeDasharray="5 4" />
  </>;
}

function Winches({ trial: t }: { trial: Sample<'winch'> }) {
  const { p, m } = useCopper();
  const rise = useTween(t.half.rise, undefined, 140);
  // A larger parcel represents more of the same cargo. Stop the clock at
  // arrival or the deadline, rather than implying the late load made it.
  const size = 0.8 * Math.cbrt(t.mass / 180);
  return <>
    <Path d="M16 88H141M199 88H324" stroke={p.muted} strokeWidth={2} strokeDasharray="5 4" />
    <Label x={170} y={95} size={22}>{t.height + ' m'}</Label>
    {[t.full, t.half].map((lift, i) => {
      const y = 138 - 50 * (i ? rise : lift.rise) / t.height;
      return <G key={i} transform={`translate(${i ? 257 : 83} 0)`}>
        <Label x={0} y={23} size={22} strong>{i ? 'Half power' : 'Full power'}</Label>
        <Path d="M-42 34H42" stroke={m.metalSide} strokeWidth={5} strokeLinecap="round" />
        <Path d={`M0 34V${y - size * 41}`} stroke={p.draw} strokeWidth={3} />
        <Freight x={0} y={y} scale={size} />
        <Path d={`M-39 ${y}h78`} stroke={p.ink} strokeWidth={4} strokeLinecap="round" />
        <Datum x={0} y={164} size={24}>{lift.fits
          ? fixed(lift.time, Math.abs(lift.time - Math.round(lift.time)) < 1e-8 ? 0 : 1) + ' s'
          : fixed(lift.rise, 0) + ' m only'}</Datum>
      </G>;
    })}
  </>;
}

export function ConstraintFigure({ trial }: { trial: Sample<'ramp' | 'slide' | 'winch'> }) {
  if (trial.kind === 'ramp') return <Ramp trial={trial} />;
  if (trial.kind === 'slide') return <Surfaces trial={trial} />;
  return <Winches trial={trial} />;
}
