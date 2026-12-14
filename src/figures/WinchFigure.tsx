import { Circle, G, Path, Rect } from 'react-native-svg';
import { weight } from '@/physics/dynamics';
import { potentialChange } from '@/physics/energy';
import { efficiency, liftSpeed, power } from '@/physics/power';
import { fixed, sig } from '@/physics/format';
import type { WinchFig } from '@/content/types';
import { winchMap, winchVectors } from './energy-layout';
import { liftFit, liftSlot } from '@/physics/energy-trials';
import { Datum, Deck, Instrument, Label, useCopper, useEnergyClip, Vector, Wheel, type Clip } from './energy-kit';

export const WINCH_VB = { w: 340, h: 230 };
export const winchPlays = (fig: WinchFig) => fig.play === true;

export function winchNumbers(fig: WinchFig, live?: number) {
  const useful = power(potentialChange(fig.m, fig.h), fig.t);
  const m = live ?? fig.m;
  return { m, useful, v: liftSpeed(useful, m), T: weight(m), eff: efficiency(useful, fig.input), heat: fig.input - useful };
}

export function winchParams(fig: WinchFig, live?: number): string {
  const n = winchNumbers(fig, live);
  return live !== undefined ? `${n.m} kg · rise ${fixed(fig.h, 1)} m`
    : `${fig.m} kg · ${fixed(fig.h, 1)} m in ${fig.t} s`;
}

function PowerMeter({ fig, n }: { fig: WinchFig; n: ReturnType<typeof winchNumbers> }) {
  const { c, p, m } = useCopper();
  const shown = fig.useful === 'shown';
  // A single, unsplit input until checked. Never encode a hidden answer by width.
  return <G>
    <Label x={207} y={20} anchor="start" size={16} color={p.label}>Mains input</Label>
    <Datum x={207} y={53} anchor="start" size={29}>{`${fig.input} W`}</Datum>
    {shown ? <>
      <Rect x={207} y={61} width={122 * n.eff} height={15} fill={c.face} />
      <Rect x={207 + 122 * n.eff} y={61} width={122 * (1 - n.eff)} height={15} fill={m.clothB} />
    </> : <Rect x={207} y={61} width={122} height={15} fill={m.metalSide} />}
    <Label x={207} y={91} anchor="start" size={16} color={c.text}>Lifting</Label>
    <Datum x={207} y={125} anchor="start" color={c.text} size={28}>{shown ? `${fixed(n.useful, 1)} W` : '? W'}</Datum>
    <Datum x={207} y={156} anchor="start" size={21}>{shown ? `Heat ${fixed(n.heat, 1)} W` : 'Heat ? W'}</Datum>
    {fig.efficiency && <>
      <Label x={207} y={181} anchor="start" size={16} color={p.label}>Efficiency</Label>
      <Datum x={207} y={216} anchor="start" color={c.text} size={26}>{fig.efficiency === 'shown' ? `${sig(n.eff * 100)}%` : '? %'}</Datum>
    </>}
  </G>;
}

function LoadMeter({ n, time }: { n: ReturnType<typeof winchNumbers>; time: number }) {
  const { c, p } = useCopper();
  const readings = [
    { title: 'Pull   mg', result: `${sig(n.T)} N`, color: p.forceText },
    { title: 'Lift speed', result: `${sig(n.v)} m s⁻¹`, color: p.ink },
    { title: 'Useful power', result: `${fixed(n.useful, 1)} W`, color: c.text },
  ];
  const fit = liftFit(time);
  return <G>
    {readings.map((item, i) => <G key={item.title}>
      <Label x={207} y={18 + 52 * i} size={16} anchor="start" color={p.label}>{item.title}</Label>
      <Datum x={207} y={48 + 52 * i} size={i === 1 ? 24 : 25} anchor="start" color={item.color}>{item.result}</Datum>
    </G>)}
    <Label x={198} y={178} anchor="start" size={16} color={p.label}>{`${liftSlot.seconds} s slot`}</Label>
    <Datum x={198} y={213} anchor="start" size={24}>{`${sig(time)} s`}</Datum>
    <Label x={331} y={213} anchor="end" size={15} strong color={fit.fits ? p.okText : p.badText}>{fit.state}</Label>
  </G>;
}

export function WinchFigure({ fig, live, ...clip }: { fig: WinchFig; live?: number } & Clip) {
  const { p, c, m } = useCopper();
  const n = winchNumbers(fig, live);
  const probe = live !== undefined, moving = fig.play || probe;
  const time = fig.h / n.v;
  const elapsed = useEnergyClip(clip, moving ? time / 4 : 0, n.m);
  const seconds = moving ? Math.min(time, elapsed * 4) : time;
  const lift = seconds * n.v;
  const { ground, perMetre, pulley, radius, hookOffset } = winchMap;
  const x = pulley[0] + radius, y = ground - lift * perMetre;
  const arrows = winchVectors(n.T, n.v);
  const label = `The ${n.m} kg pallet rises ${fixed(fig.h, 1)} m in ${sig(time)} seconds at constant speed.`
    + (moving && !clip.still ? ' The animation runs at four times actual speed.' : '')
    + (probe ? ` Upward pull ${sig(n.T)} N; speed ${sig(n.v)} m s⁻¹; useful power ${fixed(n.useful, 1)} W. Limit ${liftSlot.seconds} seconds. ${liftFit(time).state}.`
      : ` Input ${fig.input} W.` + (fig.useful === 'shown' ? ` Useful ${fixed(n.useful, 1)} W. Heating ${fixed(n.heat, 1)} W.` : '')
      + (fig.efficiency === 'shown' ? ` Efficiency ${sig(n.eff * 100)} percent.` : ''));
  return <Instrument label={label}>
    <Deck x={9} y={ground} width={185} />
    <Path d="M92 204V17H165M94 61L134 18" stroke={m.metalSide} strokeWidth={8} fill="none" strokeLinecap="round" />
    <Path d="M91 204V15H163" stroke={m.metal} strokeWidth={3} fill="none" strokeLinecap="round" />
    <Rect x={12} y={13} width={67} height={44} rx={10} fill={c.side} />
    <Rect x={12} y={13} width={62} height={40} rx={10} fill={c.face} />
    <Path d="M22 24V44M30 24V44" stroke={c.inner} strokeWidth={4} strokeLinecap="round" />
    <Wheel x={56} y={33} r={13} turn={lift * perMetre * 4} />
    <Path d={`M56 25H154Q160 25 160 31V${y - hookOffset}L136 ${y - 19}M160 ${y - hookOffset}L184 ${y - 19}`}
      fill="none" stroke={p.label} strokeWidth={2.2} />
    <Wheel x={pulley[0]} y={pulley[1]} r={radius} turn={lift * perMetre * 8} />
    <G transform={`translate(${x} ${y})`}>
      <Rect x={-37} y={-6} width={74} height={6} rx={2} fill={m.woodSide} />
      <Rect x={-34} y={-26} width={68} height={20} rx={3} fill={c.face} />
      <Path d="M-31 -25H31" stroke={c.inner} strokeWidth={2.5} />
      <Path d="M-34 -16H34M-12 -26V-16M12 -26V-16M0 -16V-6" stroke={c.lip} strokeWidth={2} />
      <Circle cy={-hookOffset} r={3.5} fill={m.metalSide} />
      {probe && <>
        <Vector x={0} y={-hookOffset} dy={-arrows.tension} force />
        <Vector x={-43} y={-5} dy={-arrows.velocity} />
      </>}
    </G>
    {Array.from({ length: 9 }, (_, i) =>
      <Path key={i} d={`M84 ${ground - i * perMetre}h${i % 2 ? 10 : 17}`} stroke={p.label} strokeWidth={1.5} />)}
    <Path d={`M81 ${y}H106`} stroke={c.face} strokeWidth={3.5} />
    <Datum x={42} y={84} size={23}>{`${n.m} kg`}</Datum>
    <Label x={42} y={112} size={15} color={p.label}>Rise</Label>
    <Datum x={42} y={138} size={23}>{`${fixed(lift, 1)} m`}</Datum>
    {(!probe || seconds < time - 1e-8) && <>
      <Label x={42} y={163} size={15} color={p.label}>Elapsed</Label>
      <Datum x={42} y={189} size={23}>{`${fixed(seconds, 1)} s`}</Datum>
    </>}
    {moving && !clip.still && <Label x={101} y={226} color={p.label} size={15}>Playback ×4</Label>}
    {probe ? <LoadMeter n={n} time={time} /> : <PowerMeter fig={fig} n={n} />}
  </Instrument>;
}
