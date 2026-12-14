import { Circle, G, Path, Rect } from 'react-native-svg';
import { slideAcceleration } from '@/physics/energy';
import { fixed, sig } from '@/physics/format';
import type { SlideFig } from '@/content/types';
import { slideNumbers } from './energy-layout';
import { chuteWindow, slideFit } from '@/physics/energy-trials';
import { Datum, Deck, Instrument, Label, useCopper, useEnergyClip, Vector, type Clip } from './energy-kit';

export { slideNumbers };
export const SLIDE_VB = { w: 340, h: 230 };
export const slidePlays = (fig: SlideFig) => fig.play === true;

export function slideParams(fig: SlideFig, live?: number): string {
  return live !== undefined ? `${fig.m} kg · drop ${fixed(fig.h, 1)} m`
    : `${fig.m} kg · drop ${fixed(fig.h, 1)} m · length ${fixed(fig.L, 1)} m`;
}

function Rider() {
  const { c, m } = useCopper();
  return <G>
    <Path d="M-1 -5L15 -13L26 -4M2 -5L17 -8L27 -2"
      stroke={m.trousers} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <Path d="M27 -2L31 -9" stroke={m.rubber} strokeWidth={6} strokeLinecap="round" />
    <Path d="M0 -7L-17 -23" stroke={c.side} strokeWidth={14} strokeLinecap="round" />
    <Path d="M-3 -8L-18 -26" stroke={c.face} strokeWidth={11} strokeLinecap="round" />
    <Path d="M-15 -22L-4 -21L7 -15" stroke={m.skinB} strokeWidth={5} strokeLinecap="round" fill="none" />
    <Circle cx={-19} cy={-34} r={8} fill={m.skinB} />
    <Path d="M-12 -39Q-26 -51 -29 -35L-25 -27L-20 -32L-19 -38Z" fill={m.hairA} />
    <Circle cx={-30} cy={-29} r={5} fill={m.hairA} />
  </G>;
}

export function SlideFigure({ fig, live, ...clip }: { fig: SlideFig; live?: number } & Clip) {
  const { p, m, c } = useCopper();
  const { L, ep, ek, heat, v } = slideNumbers(fig, live);
  const a = slideAcceleration(fig.m, fig.h, L, fig.F);
  const run = !!fig.play && live === undefined && a > 0;
  const duration = run ? Math.sqrt(2 * L / a) : 0;
  const t = useEnergyClip(clip, duration, L);
  const fraction = run ? Math.min(1, (t / duration) ** 2) : 1;
  const known = fig.heat === 'shown';
  const forceShown = fig.friction === 'shown';
  const scale = 36, top = 60, left = 54, foot = top + scale * fig.h;
  const angle = Math.asin(fig.h / L) * 180 / Math.PI;
  const slideEnd = left + scale * Math.sqrt(L ** 2 - fig.h ** 2);
  const force = forceShown ? `${sig(fig.F)} N` : 'Friction';
  const fit = live === undefined ? undefined : slideFit(v);
  const summary = `Ella, ${fig.m} kg, slides from rest. Drop ${fixed(fig.h, 1)} m, path ${fixed(L, 1)} m. Exit speed ${sig(v)} m s⁻¹.`
    + (forceShown ? ` Friction ${force} up the chute.` : '')
    + (known ? ` Of the initial ${sig(ep)} J of GPE, ${sig(ek)} J finish as motion and ${sig(heat)} J go to heating.` : '')
    + (fit ? ` Target ${chuteWindow.min} to ${chuteWindow.max} metres per second. ${fit.state}.` : '');
  return <Instrument label={summary}>
    <Deck y={foot} />
    <Path d={`M16 ${foot}V${top}H${left}V${foot}M20 88H52M20 112H52M20 136H52`}
      stroke={m.metalSide} strokeWidth={5} fill="none" />
    <Path d={`M16 ${foot - 3}V${top}H${left}`} stroke={m.metal} strokeWidth={3} fill="none" />
    <Path d={`M11 ${top}H${left}L${slideEnd} ${foot}h33`}
      stroke={m.metalSide} strokeWidth={10} strokeLinejoin="round" strokeLinecap="round" fill="none" />
    <Path d={`M11 ${top - 3}H${left}L${slideEnd} ${foot - 3}h33`}
      stroke={m.metal} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
    <G transform={`translate(${left} ${top - 5}) rotate(${angle})`}>
      {known && fraction > 0 && <Path d={`M0 5H${L * scale * fraction}`} stroke={c.face} strokeWidth={3.5} />}
      <G transform={`translate(${L * scale * fraction} 0)`}>
        <G transform="scale(1.15)"><Rider /></G>
        {forceShown && <Vector x={0} y={0} dx={-fig.F * 0.62} force />}
      </G>
    </G>
    {fit && <>
      <Label x={12} y={23} anchor="start" size={16} color={p.label}>{`Target ${chuteWindow.min}–${chuteWindow.max} m/s`}</Label>
      <Label x={12} y={47} anchor="start" strong color={fit.fits ? p.okText : p.badText}>{fit.state}</Label>
    </>}
    <Label x={328} y={20} anchor="end" size={16} color={p.label}>Exit speed</Label>
    <Datum x={328} y={52} anchor="end" size={28}>{`${fixed(v, 2)} m s⁻¹`}</Datum>
    {forceShown && <Label x={328} y={76} anchor="end" size={17} color={p.forceText}>{`Friction  ${force}`}</Label>}
    {known ? <>
      <Datum x={12} y={184} size={22} anchor="start">{`Motion  ${sig(ek)} J`}</Datum>
      <Datum x={328} y={184} size={22} anchor="end" color={c.text}>{`Heat  ${sig(heat)} J`}</Datum>
      <Rect x={12} y={191} width={316 * ek / ep} height={14} fill={m.clothB} />
      <Rect x={12 + 316 * ek / ep} y={191} width={316 * heat / ep} height={14} fill={c.face} />
      <Label x={170} y={222} size={16} color={p.label}>{`GPE lost  ${sig(ep)} J`}</Label>
    </> : <>
      <Label x={17} y={188} anchor="start" color={p.label}>At the top</Label>
      <Datum x={17} y={218} anchor="start" size={23}>At rest</Datum>
      <Label x={323} y={187} anchor="end" color={p.label}>At the foot</Label>
      <Datum x={326} y={218} anchor="end" color={c.text} size={26}>Heat ?</Datum>
    </>}
  </Instrument>;
}
