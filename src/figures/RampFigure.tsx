import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { fixed, sig } from '@/physics/format';
import type { RampFig } from '@/content/types';
import { useReducedMotionPref } from '@/ui/parts';
import type { DrawClock } from './anim';
import { rampStage, rampWorkRows } from './energy-layout';
import { rampSlot } from '@/physics/energy-trials';
import { Datum, Deck, Gauge, Instrument, Label, useCopper, useEnergyClip, Vector, Wheel } from './energy-kit';

export const RAMP_VB = { w: 340, h: 230 };

export function rampParams(fig: RampFig, live?: number): string {
  return live === undefined ? `${fig.m} kg · no friction` : '';
}

// On a feasible setting the washer travels up the ramp once at constant speed.
// The tail is outside the casing, so the head ends where the hand would push.
function Washer({ stage }: { stage: ReturnType<typeof rampStage> }) {
  const { p, m, c } = useCopper();
  const { start, finish, scale, pushLength } = stage;
  const moving = finish > start, duration = 0.65;
  const still = useReducedMotionPref();
  const t = useEnergyClip({ playing: moving, still }, moving ? duration : 0);
  const at = start + (finish - start) * t / duration;
  return <G transform={`translate(${at} -2) scale(${scale})`}>
    <Ellipse rx={28} ry={3.5} fill={p.ink} opacity={0.14} />
    <Path d="M14 -51L24 -56V-5L14 0Z" fill={c.side} />
    <Path d="M-25 -51L-15 -56H24L14 -51Z" fill={c.inner} />
    <Rect x={-25} y={-51} width={40} height={51} rx={2} fill={c.face} />
    <Path d="M-20 -45H-8" stroke={m.ball} strokeWidth={3} />
    <Circle cx={8} cy={-45} r={2.5} fill={c.lip} />
    <Wheel x={-5} y={-23} r={14} />
    <Path d="M-15 -22Q-15 -33 -4 -33" stroke={m.ball} strokeWidth={2} fill="none" />
    <Vector x={-25 - pushLength} y={-43} dx={pushLength} force />
  </G>;
}

export function RampFigure({ fig, live }: { fig: RampFig; live?: number; clock?: DrawClock }) {
  const { p, m, c } = useCopper();
  const stage = rampStage(fig, live);
  const { L, F, work, length, rise, run, fit, ground, edge } = stage;
  const known = fig.push === 'shown';
  const rows = rampWorkRows(fig, live);
  const angle = Math.atan2(-rise, run) * 180 / Math.PI;
  const top = ground - rise;
  const force = known ? `${fixed(F, 1)} N` : 'F = ?';
  const mark = edge - rampSlot.floor * (length / L);
  const spoken = fit ? ` Floor used ${fixed(fit.floor, 2)} metres of ${rampSlot.floor.toFixed(1)}. Push limit ${rampSlot.push} N. ${fit.state}.`
    + (fit.fits ? ' The load reaches the van.' : '') : '';
  return <Instrument label={`A ${fig.m} kg washing machine goes up a smooth ${fixed(L, 1)} metre ramp to the van floor, ${fixed(fig.h, 1)} metres up. Push along the ramp: ${force}. ${rows.join('. ')}${spoken}`}>
    <Label x={12} y={21} anchor="start" color={p.label}>Push along ramp</Label>
    <Datum x={12} y={54} anchor="start" color={p.forceText} size={29}>{force}</Datum>
    {rows.length > 0 && <>
      <Label x={329} y={21} anchor="end" color={p.label}>{fit ? 'Work needed' : 'Work either way'}</Label>
      <Datum x={329} y={54} anchor="end" color={c.text} size={29}>{`${sig(work)} J`}</Datum>
    </>}
    <Deck y={ground} />
    <Path d="M248 124V77H278Q288 77 293 89L309 120L328 128V169H248Z" fill={m.metal} />
    <Path d="M257 86H278L296 119H257Z" fill={m.rubber} />
    <Path d="M263 112L280 92L283 99L270 112Z" fill={m.metalSide} />
    <Path d="M247 123H304L328 131V168H247Z" fill={c.face} />
    <Path d="M247 124H308" stroke={c.inner} strokeWidth={4} />
    <Rect x={247} y={152} width={81} height={19} rx={4} fill={c.side} />
    <Wheel x={295} y={172} r={23} />
    <G transform={`translate(${edge - run} ${ground}) rotate(${angle})`}>
      <Path d={`M0 0H${length}v7H4Z`} fill={m.metalSide} />
      <Path d={`M0 -1H${length}`} stroke={p.label} strokeWidth={2} />
      <Washer key={fit?.fits ? 'loading' : 'parked'} stage={stage} />
    </G>
    <Gauge x={edge - 7} y={top + 8} length={rise - 8} vertical />
    {fit ? <>
      <Path d={`M${mark} ${ground - 9}v22M${mark} ${ground + 6}H${edge}`}
        stroke={fit.overFloor ? p.badText : p.label} strokeDasharray="4 3" strokeWidth={2} fill="none" />
      {fit.overFloor && <Path d={`M${edge - run} ${ground + 4}H${mark}`} stroke={p.badText} strokeWidth={5} />}
      <Datum x={11} y={224} anchor="start" size={22}>{`Floor ${fixed(fit.floor, 2)} m`}</Datum>
      <Label x={329} y={224} anchor="end" strong size={19} color={fit.fits ? p.okText : p.badText}>{fit.state}</Label>
    </> : <>
      <Datum x={11} y={224} anchor="start" size={22}>{`Ramp ${fixed(L, 1)} m`}</Datum>
      <Datum x={329} y={224} anchor="end" size={22}>{`Rise ${fixed(fig.h, 1)} m`}</Datum>
    </>}
  </Instrument>;
}
