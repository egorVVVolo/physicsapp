import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { flightTime, launchParts, type Launch } from '@/physics/projectile';
import { speedAfterDrop } from '@/physics/energy';
import { fixed, sig } from '@/physics/format';
import type { CliffFig } from '@/content/types';
import { cliffMap, cliffProbe } from './energy-layout';
import { Datum, Instrument, Label, useCopper, useEnergyClip, Vector, type Clip } from './energy-kit';

export const CLIFF_VB = { w: 340, h: 230 };
export const cliffPlays = (fig: CliffFig) => fig.play === true;

const { sea, edge, perMetre, column } = cliffMap;
const launch = (fig: CliffFig, angle: number) => ({ u: fig.u, angle, h: fig.h, m: fig.m });

export function cliffParams(fig: CliffFig, live?: number) {
  const follow = fig.stones.find(s => s.id === fig.follow);
  if (follow && live !== undefined && fig.u === 0) return '';
  if (follow) return `${fig.stones.length > 1 ? follow.id + ' · ' : ''}${fixed(fig.m, 2)} kg · no drag`;
  return fig.u ? `${fig.u} m s⁻¹ · no drag` : 'Dropped from rest · no drag';
}

// A quadratic Bézier with the true initial tangent and the physical endpoint.
// Its parameter runs in time, so progress and the stone agree at every instant.
function trail(l: Launch & { m: number }, t: number) {
  const { ux, uy } = launchParts(l);
  const x = edge, y = sea - l.h * perMetre;
  const tip = cliffProbe(l, t), half = 0.5 * t * perMetre;
  return `M${x} ${y}Q${x + ux * half} ${y - uy * half} ${tip.x} ${tip.y}`;
}

function Coast({ h }: { h: number }) {
  const { m, p, c } = useCopper();
  const top = sea - h * perMetre;
  return <G>
    <Path d={`M6 ${top}H52L44 ${top + 18}L50 ${top + 31}L39 167L49 185H6Z`} fill={m.metalSide} />
    <Path d={`M6 ${top}H45L29 ${top + 23}L32 151L22 179H6Z`} fill={m.metal} />
    <Path d={`M7 ${top + 7}L32 ${top + 7}L17 ${top + 28}L8 158Z`} fill={p.drawFill} />
    <Path d={`M6 ${top}H53L49 ${top + 6}H6Z`} fill={c.face} />
    <Path d={`M9 ${top - 4}H45`} stroke={c.inner} strokeWidth={3} strokeLinecap="round" />
    <Datum x={33} y={top - 11} size={22}>{`${h} m`}</Datum>
    <Path d={`M6 ${sea}H232V212Q178 223 100 214T6 221Z`} fill={m.water} />
    <Path d={`M6 ${sea}H232`} stroke={m.waterLine} strokeWidth={3} />
    <Path d="M20 190H42M50 198H71M119 193H139M99 201H115M21 211H38M153 207H173"
      stroke={m.waterLine} strokeWidth={2} strokeLinecap="round" />
  </G>;
}

function Stores({ probe, halfway }: { probe: ReturnType<typeof cliffProbe>; halfway: boolean }) {
  const { c, p, m } = useCopper();
  const { ep, ek, total } = probe;
  const { x, k, w } = column;
  const top = sea - total * k, mid = (top + sea) / 2;
  const compare = Math.abs(ek - ep) < 1e-8 ? 'Stores match' : ek < ep ? 'Less in motion' : 'More in motion';
  return <G>
    {!halfway && <>
      <Label x={328} y={16} color={p.label} size={16} anchor="end">Total</Label>
      <Datum x={331} y={51} size={26} anchor="end">{`${sig(total)} J`}</Datum>
    </>}
    {ep > 0 && <Rect x={x} y={sea - ep * k} width={w} height={ep * k} fill={m.clothB} />}
    {ek > 0 && <Rect x={x} y={top} width={w} height={ek * k} fill={c.face} />}
    <Path d={`M${x - 3} ${top}h${w + 6}M${x - 3} ${sea}h${w + 6}`} stroke={p.label} strokeWidth={1.6} />
    {halfway && <>
      <Path d={`M${x - 13} ${mid}h${w + 17}`} stroke={p.ink} strokeDasharray="3 2" strokeWidth={2} />
      {compare === 'Stores match' && <Label x={331} y={207} size={16} strong color={p.okText} anchor="end">{compare}</Label>}
    </>}
    <Label x={331} y={73} anchor="end" color={c.text} size={16}>Motion</Label>
    <Datum x={331} y={103} anchor="end" size={25} color={c.text}>{`${sig(ek)} J`}</Datum>
    <Label x={331} y={133} anchor="end" color={p.label} size={16}>GPE</Label>
    <Datum x={331} y={163} anchor="end" size={25}>{`${sig(ep)} J`}</Datum>
  </G>;
}

function Stone({ x, y }: { x: number; y: number }) {
  const { c } = useCopper();
  return <G transform={`translate(${x} ${y})`}>
    <Circle r={9.1} fill={c.lip} />
    <Circle cx={-1} cy={-1.3} r={7.4} fill={c.face} />
    <Ellipse cx={-2} cy={-3} rx={2.7} ry={1.7} fill={c.inner} />
  </G>;
}

export function CliffFigure({ fig, live, ...clip }: { fig: CliffFig; live?: number } & Clip) {
  const { p, c, m } = useCopper();
  const paths = fig.stones.map(s => {
    const l = launch(fig, s.angle);
    return { ...s, l, end: flightTime(l) };
  });
  const duration = Math.max(...paths.map(s => s.end));
  const animate = fig.play && live === undefined;
  const t = useEnergyClip(clip, animate ? duration : 0);
  const followed = paths.find(s => s.id === fig.follow);
  const probe = followed && cliffProbe(followed.l, live ?? 0);
  const halfway = fig.u === 0 && live !== undefined;
  const speed = speedAfterDrop(fig.u, fig.h), exposed = fig.landing === 'shown';
  const single = paths.length === 1;
  const motion = fig.u ? paths.map(s => `${s.id} at ${s.angle} degrees`).join(', ') : 'Dropped from rest';
  const label = `${fig.h} m above sea level. No drag. Initial speed ${fig.u} metres per second. ${motion}.`
    + (probe ? ` At ${fixed(live ?? 0, 2)} seconds, speed ${fixed(probe.speed, 1)} metres per second; kinetic energy ${sig(probe.ek)} J and GPE ${sig(probe.ep)} J. Total ${sig(probe.total)} J.` : '')
    + (probe && halfway ? ` Motion energy is ${Math.abs(probe.ek - probe.ep) < 1e-8 ? 'equal to' : probe.ek < probe.ep ? 'below' : 'above'} half the total.` : '')
    + (exposed ? ` Impact speed ${fixed(speed, 1)} metres per second for each stone.` : '');
  return <Instrument label={label}>
    <Coast h={fig.h} />
    {paths.map(s => {
      const active = !followed || s === followed;
      const at = animate ? Math.min(t, s.end) : followed ? Math.min(live ?? 0, s.end) : s.end;
      const ball = cliffProbe(s.l, at);
      const traversed = (animate || followed) && active;
      const splash = animate && at >= s.end;
      return <G key={s.id} opacity={active ? 1 : 0.22}>
        <Path d={trail(s.l, s.end)} stroke={p.label} strokeWidth={1.6} strokeDasharray="4 4" fill="none" />
        {traversed && at > 0 && <Path d={trail(s.l, at)} stroke={c.text} strokeWidth={3.2} fill="none" />}
        {!followed && s.id !== '' && <Label x={s.angle > 0 ? 111 : s.angle < 0 ? 73 : 112}
          y={s.angle > 0 ? 35 : s.angle < 0 ? 133 : 72} color={p.ink} size={16} strong>{s.id}</Label>}
        {(followed === s || exposed) && <Vector x={ball.x} y={ball.y} dx={ball.tip[0] - ball.x} dy={ball.tip[1] - ball.y} />}
        {splash ? <G transform={`translate(${ball.x} ${sea})`}>
          <Ellipse rx={11} ry={3.5} fill={m.waterLine} />
          <Path d="M-10 -2L-15 -8M-5 -6L-7 -16M2 -6L7 -14" stroke={m.waterLine} strokeWidth={3} strokeLinecap="round" />
        </G> : active && <Stone x={ball.x} y={ball.y} />}
      </G>;
    })}
    {!followed && !animate && fig.u > 0 && paths.map(s => {
      const v = cliffProbe(s.l, 0);
      return <Vector key={s.id} x={v.x} y={v.y} dx={v.tip[0] - v.x} dy={v.tip[1] - v.y} />;
    })}
    {!followed && <Stone x={edge} y={sea - perMetre * fig.h} />}
    {probe ? <>
      {!halfway && <Datum x={13} y={218} anchor="start" size={25}>{`${fixed(probe.speed, 1)} m s⁻¹`}</Datum>}
      <Stores probe={probe} halfway={halfway} />
    </> : <>
      <Label x={278} y={30} color={p.label} size={16}>{fig.landing ? 'At the sea' : 'At release'}</Label>
      {fig.landing && <Label x={278} y={52} color={p.label} size={16}>m s⁻¹</Label>}
      {paths.map((s, i) => <G key={s.id}>
        <Label x={235} y={82 + i * 36} anchor="start" color={c.text} strong>{s.id}</Label>
        <Datum x={331} y={82 + i * 36} anchor="end" size={25}>{fig.landing
          ? exposed ? fixed(speed, 1) : '?' : `${s.angle > 0 ? '+' : ''}${s.angle}°`}</Datum>
      </G>)}
      {animate && <Datum x={331} y={214} size={24} anchor="end">{`${fixed(t, 2)} s`}</Datum>}
      {!animate && single && fig.u === 0 && <Label x={285} y={122} color={p.label} size={16}>Free fall</Label>}
    </>}
  </Instrument>;
}
