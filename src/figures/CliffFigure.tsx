import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { flightTime, launchParts, type Launch } from '@/physics/projectile';
import { speedAfterDrop } from '@/physics/energy';
import { fixed, sig } from '@/physics/format';
import type { CliffFig } from '@/content/types';
import { cliffMap, cliffProbe, dropCamera, flightExposures } from './energy-layout';
import { Datum, Instrument, Label, useCopper, useEnergyClip, Vector, type Clip } from './energy-kit';

export const CLIFF_VB = { w: 340, h: 230 };
export const cliffPlays = (fig: CliffFig) => fig.play === true;

const { sea, edge, column } = cliffMap;
const launch = (fig: CliffFig, angle: number) => ({ u: fig.u, angle, h: fig.h, m: fig.m });

export function cliffParams(fig: CliffFig, live?: number) {
  const follow = fig.stones.find(s => s.id === fig.follow);
  if (follow && live !== undefined && fig.u === 0) return '';
  if (follow) return `${fig.stones.length > 1 ? follow.id + ' · ' : ''}${fixed(fig.m, 2)} kg · no drag`;
  return fig.u ? `${fig.u} m s⁻¹ · no drag` : 'Dropped from rest · no drag';
}

// A quadratic Bézier with the true initial tangent and the physical endpoint.
// Its parameter runs in time, so progress and the stone agree at every instant.
function trail(l: Launch & { m: number }, t: number, perMetre: number) {
  const { ux, uy } = launchParts(l);
  const x = edge, y = sea - l.h * perMetre;
  const tip = cliffProbe(l, t, perMetre), half = 0.5 * t * perMetre;
  return `M${x} ${y}Q${x + ux * half} ${y - uy * half} ${tip.x} ${tip.y}`;
}

function Coast({ h, perMetre, waterEnd }: { h: number; perMetre: number; waterEnd: number }) {
  const { m, p, c } = useCopper();
  const top = sea - h * perMetre;
  return <G>
    <Path d={`M6 ${top}H52L44 ${top + 18}L50 ${top + 31}L39 167L49 185H6Z`} fill={m.metalSide} />
    <Path d={`M6 ${top}H45L29 ${top + 23}L32 151L22 179H6Z`} fill={m.metal} />
    <Path d={`M7 ${top + 7}L32 ${top + 7}L17 ${top + 28}L8 158Z`} fill={p.drawFill} />
    <Path d={`M6 ${top}H53L49 ${top + 6}H6Z`} fill={c.face} />
    <Path d={`M9 ${top - 4}H45`} stroke={c.inner} strokeWidth={3} strokeLinecap="round" />
    <Datum x={53} y={top - 19} anchor="end" size={21}>{`${h} m`}</Datum>
    <Path d={`M6 ${sea}H${waterEnd}V212Q178 223 100 214T6 221Z`} fill={m.water} />
    <Path d={`M6 ${sea}H${waterEnd}`} stroke={m.waterLine} strokeWidth={3} />
    <Path d="M20 190H42M50 198H71M119 193H139M99 201H115M21 211H38M153 207H173"
      stroke={m.waterLine} strokeWidth={2} strokeLinecap="round" />
  </G>;
}

// A side-on high-speed camera. Its sight line meets the midpoint on both
// the cliff and the energy column. Only the time of the photo is latched.
function Camera({ midY, shot, columnX }: ReturnType<typeof dropCamera>) {
  const { p, c, m } = useCopper();
  const ready = shot === undefined;
  const ink = ready ? p.label : c.text;
  return <G transform={`translate(0 ${midY})`}>
    <Path d={`M${edge} 0H${columnX}`} stroke={ink} strokeDasharray="4 4" strokeWidth={2} fill="none" />
    <G transform="translate(137 0)">
      <Path d="M-17 0L-29 -10V10Z" fill={m.metalSide} />
      <Rect x={-19} y={-13} width={39} height={26} rx={6} fill={ink} />
      <Rect x={-12} y={-7} width={21} height={14} rx={2} fill={p.paper} />
      <Circle cx={-2} r={5} fill={ready ? m.metal : c.face} />
      <Path d="M-9 13L-18 29M0 13V29M9 13L18 29" stroke={ink} strokeWidth={3} strokeLinecap="round" />
    </G>
    {!ready && <>
      <Path d={`M${edge - 6} -14h-8v8M${edge + 6} -14h8v8M${edge - 6} 14h-8v-8M${edge + 6} 14h8v-8`}
        stroke={ink} strokeWidth={2.5} fill="none" />
      <Label x={137} y={-66} size={16} color={p.label}>Photo taken</Label>
      <Datum x={137} y={-32} size={28} color={c.text}>{`${fixed(shot, 2)} s`}</Datum>
    </>}
  </G>;
}

// A sub-joule reading needs one extra digit (0.986 J just before impact).
// Reserve its space without rounding the energy away or moving the column.
function StoreValue({ value, y, color }: { value: number; y: number; color?: string }) {
  const reading = sig(value);
  return <Datum x={column.valueX} y={y} anchor="end" color={color} size={reading.length > 4 ? 21 : 25}>{`${reading} J`}</Datum>;
}

function Stores({ probe, camera }: {
  probe: ReturnType<typeof cliffProbe>; camera?: ReturnType<typeof dropCamera>;
}) {
  const { c, p, m } = useCopper();
  const { ep, ek, total } = probe;
  const x = camera?.columnX ?? column.x, w = column.w;
  const k = camera ? camera.span / total : column.k;
  const top = sea - total * k;
  return <G>
    {!camera && <>
      <Label x={328} y={16} color={p.label} size={16} anchor="end">Total</Label>
      <StoreValue value={total} y={51} />
    </>}
    {ep > 0 && <Rect x={x} y={sea - ep * k} width={w} height={ep * k} fill={m.clothB} />}
    {ek > 0 && <Rect x={x} y={top} width={w} height={ek * k} fill={c.face} />}
    <Path d={`M${x - 3} ${top}h${w + 6}M${x - 3} ${sea}h${w + 6}`} stroke={p.label} strokeWidth={1.6} />
    {camera && <Path d={`M${x - 4} ${camera.midY}h${w + 8}`} stroke={p.ink} strokeDasharray="3 2" strokeWidth={2} />}
    <Label x={column.valueX} y={73} anchor="end" color={c.text} size={16}>Kinetic</Label>
    <StoreValue value={ek} y={103} color={c.text} />
    <Label x={column.valueX} y={133} anchor="end" color={p.label} size={16}>GPE</Label>
    <StoreValue value={ep} y={163} />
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
  const camera = followed && fig.u === 0 && fig.h > 0 && live !== undefined ? dropCamera(fig.h, live) : undefined;
  const perMetre = camera?.perMetre ?? cliffMap.perMetre;
  const probe = followed && cliffProbe(followed.l, live ?? 0, perMetre);
  const speed = speedAfterDrop(fig.u, fig.h), exposed = fig.landing === 'shown';
  const single = paths.length === 1;
  const exposures = animate && single && !followed && paths[0].angle === 0 && fig.u > 0;
  const motion = fig.u ? paths.map(s => `${s.id} at ${s.angle} degrees`).join(', ') : 'Dropped from rest';
  const label = `${fig.h} m above sea level. No drag. Initial speed ${fig.u} metres per second. ${motion}.`
    + (exposures ? ' Positions are marked at intervals of 0.40 seconds.' : '')
    + (probe ? ` At ${fixed(live ?? 0, 2)} seconds, speed ${fixed(probe.speed, 1)} metres per second; kinetic energy ${sig(probe.ek)} J and GPE ${sig(probe.ep)} J. Total ${sig(probe.total)} J.` : '')
    + (camera ? camera.shot === undefined ? ' The camera is waiting for equal stores.'
      : ` The camera captured equal stores halfway down at approximately ${fixed(camera.shot, 2)} seconds.` : '')
    + (exposed ? ` Impact speed ${fixed(speed, 1)} metres per second for each stone.` : '');
  return <Instrument label={label}>
    {!camera && fig.u > 0 && <G>
      <Path d="M6 138L53 110L92 132L144 113L204 148L232 141V173H6Z" fill={m.waterLine} opacity={.13} />
      <Path d="M6 151L53 136L94 160L164 147L232 163V173H6Z" fill={m.waterLine} opacity={.16} />
    </G>}
    <Coast h={fig.h} perMetre={perMetre} waterEnd={(camera?.columnX ?? column.x) - 8} />
    {camera && <Camera {...camera} />}
    {paths.map(s => {
      const active = !followed || s === followed;
      const at = animate ? Math.min(t, s.end) : followed ? Math.min(live ?? 0, s.end) : s.end;
      const ball = cliffProbe(s.l, at, perMetre);
      const traversed = (animate || followed) && active;
      const splash = animate && at >= s.end;
      return <G key={s.id} opacity={active ? 1 : 0.22}>
        <Path d={trail(s.l, s.end, perMetre)} stroke={p.label} strokeWidth={1.6} strokeDasharray="4 4" fill="none" />
        {traversed && at > 0 && <Path d={trail(s.l, at, perMetre)} stroke={c.text} strokeWidth={3.2} fill="none" />}
        {exposures && flightExposures(s.l, at).map(({ x, y }, i) => (
          <G key={i}>
            <Path d={`M${x} ${sea - fig.h * perMetre}V${y}`} stroke={p.label} strokeDasharray="3 4" strokeWidth={1.4} opacity={.7} />
            <Circle cx={x} cy={y} r={4.5} fill={c.text} stroke={p.page} strokeWidth={1.6} />
          </G>
        ))}
        {!followed && !exposures && s.id !== '' && <Label x={s.angle > 0 ? 111 : s.angle < 0 ? 73 : 112}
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
      {!camera && <Datum x={13} y={218} anchor="start" size={25}>{`${fixed(probe.speed, 1)} m s⁻¹`}</Datum>}
      <Stores probe={probe} camera={camera} />
    </> : <>
      <Label x={278} y={30} color={p.label} size={16}>{fig.landing ? 'At the sea' : 'At release'}</Label>
      {fig.landing && <Label x={278} y={52} color={p.label} size={16}>m s⁻¹</Label>}
      {paths.map((s, i) => <G key={s.id}>
        <Label x={235} y={82 + i * 36} anchor="start" color={c.text} strong>{s.id}</Label>
        <Datum x={331} y={82 + i * 36} anchor="end" size={25}>{fig.landing
          ? exposed ? fixed(speed, 1) : '?' : `${s.angle > 0 ? '+' : ''}${s.angle}°`}</Datum>
      </G>)}
      {exposures && <Label x={331} y={128} size={16} anchor="end" color={p.label}>Every 0.40 s</Label>}
      {animate && <Datum x={331} y={214} size={24} anchor="end">{`${fixed(t, 2)} s`}</Datum>}
      {!animate && single && fig.u === 0 && <Label x={285} y={122} color={p.label} size={16}>Free fall</Label>}
    </>}
  </Instrument>;
}
