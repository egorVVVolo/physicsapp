import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { useTween } from './anim';
import { workDone } from '@/physics/work';
import { components } from '@/physics/vectors';
import { fixed } from '@/physics/format';
import type { PlatformFig, PlatformLane } from '@/content/types';
import { Datum, Deck, Freight, Instrument, Label, useCopper, useEnergyClip, Vector, Wheel, type Clip } from './energy-kit';

export const PLATFORM_VB = { w: 340, h: 230 };
export const platformPlays = (fig: PlatformFig) => fig.play === true;

export function platformLanes(fig: PlatformFig, live?: number) {
  return fig.lanes.map((lane, i) => {
    const angle = i === 0 && live !== undefined ? live : lane.angle;
    const c = components(lane.F, angle);
    return { ...lane, angle, work: workDone(lane.F, fig.dist, angle),
      along: Math.abs(c.along) < 1e-9 ? 0 : c.along, across: c.across };
  });
}

export function platformParams(fig: PlatformFig, live?: number): string {
  if (live === undefined) return fig.header;
  const lane = platformLanes(fig, live)[0];
  return `Pull ${lane.F} N · over ${fig.dist} m`;
}

function Case({ x, y, scale = 1, turn = 0 }: { x: number; y: number; scale?: number; turn?: number }) {
  const { c, m } = useCopper();
  return <G transform={`translate(${x} ${y}) scale(${scale})`}>
    <Path d="M-10 -66V-76H10V-66" stroke={m.rubber} strokeWidth={4} strokeLinejoin="round" fill="none" />
    <Rect x={-27} y={-68} width={54} height={61} rx={8} fill={c.side} />
    <Rect x={-27} y={-68} width={46} height={61} rx={8} fill={c.face} />
    <Path d="M-21 -59Q-21 -63 -17 -63H12M-17 -54V-20M-4 -54V-20M9 -54V-20"
      stroke={c.inner} strokeWidth={4} strokeLinecap="round" fill="none" />
    <Path d="M22 -57V-16" stroke={c.lip} strokeWidth={2} />
    <Wheel x={-16} y={-5} r={5} turn={turn} /><Wheel x={16} y={-5} r={5} turn={turn} />
  </G>;
}

function PullLab({ lane, distance, focused }: { lane: ReturnType<typeof platformLanes>[number]; distance: number; focused: boolean }) {
  const { p, c } = useCopper();
  const r = 112;
  const { along, across, angle, work, F } = lane;
  const dx = r * along / F, dy = -r * across / F;
  const x = 170, y = 124;
  return <G>
    <Path d={lane.name === 'TEST' ? 'M58 124A112 112 0 0 1 282 124' : 'M170 12A112 112 0 0 1 282 124'} fill="none" stroke={p.drawFillDark} strokeWidth={2} />
    {Array.from({ length: lane.name === 'TEST' ? 13 : 7 }, (_, i) =>
      <Path key={i} d={i % 3 ? 'M277 124H282' : 'M272 124H285'} stroke={p.label} strokeWidth={i % 3 ? 1 : 2}
        transform={`rotate(${-15 * i} 170 124)`} />)}
    <Datum x={10} y={33} anchor="start">{`${angle}°`}</Datum>
    <Datum x={330} y={33} anchor="end" color={c.text} size={29}>{`${lane.name === 'TEST' && work > 0 ? '+' : ''}${fixed(work, 0)} J`}</Datum>
    <Deck y={202} />
    <Case x={x} y={202} scale={78 / 76} />
    <Path d="M39 124H303" stroke={p.label} strokeWidth={1.2} strokeDasharray="4 4" />
    <Path d={`M${x + dx} ${y + dy}V${y}`} stroke={focused ? p.label : p.force} strokeWidth={1.7} strokeDasharray="4 3" />
    {focused && <Vector x={x} y={y} dx={dx} dy={dy} force color={p.label} subtle />}
    <Vector x={x} y={y} dx={dx} force subtle={!focused} />
    {!focused && <Vector x={x} y={y} dx={dx} dy={dy} force />}
    <Circle cx={x} cy={y} r={4.5} fill={p.force} />
    <Label x={11} y={157} anchor="start" size={focused ? 17 : 15} color={focused ? p.forceText : p.label} strong={focused}>Along the floor</Label>
    <Datum x={11} y={185} anchor="start" size={focused ? 27 : 24} color={p.forceText}>{`${fixed(along, 1)} N`}</Datum>
    <Label x={321} y={157} anchor="end" size={15} color={p.label}>Upwards</Label>
    <Datum x={329} y={185} anchor="end" size={focused ? 22 : 24} color={focused ? p.label : p.forceText}>{`${fixed(across, 1)} N`}</Datum>
    <Label x={147} y={225} anchor="end" size={17}>{`${distance} m`}</Label><Vector x={161} y={219} dx={126} />
  </G>;
}

export function PlatformFigure({ fig, live, inspecting, ...clip }: { fig: PlatformFig; inspecting?: boolean; live?: number } & Clip) {
  const { p, c, m } = useCopper();
  const lanes = platformLanes(fig, live);
  const trace = useTween(inspecting ? 1 : 0, undefined, 680);
  const t = useEnergyClip(clip, fig.play && live === undefined ? 3 : 0);
  const progress = fig.play ? t / 3 : 1;
  const pair = lanes.length > 1;
  const scale = 70 / Math.max(...lanes.map(l => Math.max(l.F, l.friction ?? 0)));
  const description = lanes.map(l => `${l.name}, ${l.how === 'carry' ? 'carried' : l.how === 'pull' ? 'pulled' : 'pushed'} ${fig.dist} metres right.`
    + (fig.forces ? ` Force ${fixed(l.F, 1)} N at ${l.angle} degrees.` : '')
    + (l.friction ? ` Friction ${l.friction} N to the left.` : '')
    + (fig.split ? ` Along the floor ${fixed(l.along, 1)} N; upwards ${fixed(l.across, 1)} N.` : '')
    + (fig.work === 'shown' ? ` Work by hand ${fixed(l.work, 0)} J.` : '')).join(' ');
  return <Instrument label={description}>
    {pair && <Path d="M170 8V220" stroke={p.paperLine} strokeWidth={1.3} />}
    {lanes.map((l, i) => {
      if (!pair && l.how === 'pull') return <PullLab key={l.name} lane={l} distance={fig.dist} focused={fig.focus === 'along-floor'} />;
      const x = pair ? (i ? 237 : 85) : 170;
      const middle = pair ? 85 + i * 170 : 170;
      const y = l.how === 'carry' ? 169 : 185;
      const raised = l.how === 'carry';
      const box = l.load === 'box';
      const caseScale = pair ? 1.13 : 1.27;
      const grip = y - 76 * caseScale;
      const name = l.name.charAt(0) + l.name.slice(1).toLowerCase();
      const force = `${fixed(l.F, 0)} N`;
      return <G key={l.name}>
        <Deck x={pair ? i * 170 + 9 : 8} y={185} width={pair ? 152 : 324} travel={progress * 300} />
        <Ellipse cx={x + 5} cy={185} rx={box ? 63 : 33} ry={4} fill={p.ink} opacity={raised ? 0.1 : 0.16} />
        <Label x={pair ? i * 170 + 12 : 13} y={20} anchor="start" size={16} color={p.label} strong>{name}</Label>
        {fig.work && <Datum x={pair ? i * 170 + 154 : 327} y={36} anchor="end" color={c.text}>
          {`${fig.work === 'shown' ? fixed(l.work, 0) : '?'} J`}
        </Datum>}
        {box ? <>
          <Freight x={x} y={185} scale={2.2} />
          <Vector x={x - 76} y={143} dx={l.F * scale} force />
          <Vector x={x + 69} y={181} dx={-(l.friction ?? 0) * scale} force />
          <Datum x={84} y={133} anchor="end" color={p.forceText} size={23}>{force}</Datum>
          <Datum x={248} y={169} anchor="start" color={p.forceText} size={23}>{`${l.friction} N`}</Datum>
          <Label x={x} y={73} size={18}>Steady speed</Label>
        </> : <>
          <Case x={x} y={y} scale={caseScale} turn={raised ? 0 : progress * 720} />
          {raised ? <G transform={`translate(${x} ${grip})`}>
            <Path d="M-65 -20L-37 -11L-12 -6" stroke={m.clothB} strokeWidth={18} fill="none" strokeLinecap="round" />
            <Path d="M-21 -15L-25 1" stroke={m.trousers} strokeWidth={6} />
            <Path d="M-17 -6L-7 -4L3 0" stroke={m.skinB} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <Path d="M-10 -1V6H10V-1" stroke={m.rubber} strokeWidth={3} fill="none" />
          </G> : <G transform={`translate(${x} ${grip})`}>
            <Path d="M0 0L31 -53.7" stroke={m.metalSide} strokeWidth={5} strokeLinecap="round" />
            <Path d="M80 -42L44 -50" stroke={m.clothB} strokeWidth={17} strokeLinecap="round" />
            <Path d="M52 -57L49 -41" stroke={m.trousers} strokeWidth={6} />
            <Path d="M43 -50L31 -54L26 -49" stroke={m.skinB} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </G>}
          {fig.forces && <>
            {/* Place the pull at the grip so the short 40 N vector is distinct from the rigid handle. */}
            <Vector x={raised ? x : x + 31} y={raised ? grip : grip - 53.7} dx={l.along * scale} dy={-l.across * scale} force />
            {inspecting && trace < 1 && <Circle
              cx={(raised ? x : x + 31) + trace * l.along * scale}
              cy={(raised ? grip : grip - 53.7) - trace * l.across * scale}
              r={5} stroke={p.page} strokeWidth={1.6} fill={p.force} opacity={1 - trace ** 5} />}
            <Datum x={raised ? x + 13 : x + 49} y={raised ? 81 : 65} size={22} anchor="start" color={p.forceText}>{force}</Datum>
          </>}
          {!raised && <>
            <Path d={`M${x} ${grip}h79M${x + 34} ${grip}a34 34 0 0 0 -17 -29.45`} fill="none" stroke={p.label} strokeWidth={1.4} strokeDasharray="4 3" />
            <Label x={x + 55} y={grip - 7} size={18}>{`${l.angle}°`}</Label>
            {fig.split && <>
              <Path d={`M${x + 31} ${grip - 53.7}V${grip}`} fill="none" stroke={p.force} strokeDasharray="4 4" />
              <Datum x={x + 64} y={143} size={22} color={p.forceText}>{`${fixed(l.along, 0)} N`}</Datum>
              <Label x={x + 64} y={164} size={15} color={p.label}>along</Label>
            </>}
          </>}
        </>}
        <Label x={middle - 9} y={221} anchor="end">{`${fixed(progress * fig.dist, 0)} m`}</Label>
        <Vector x={middle + 4} y={215} dx={51} />
      </G>;
    })}
  </Instrument>;
}
