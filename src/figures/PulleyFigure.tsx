import { Circle, G, Path, Rect } from 'react-native-svg';
import { fixed } from '@/physics/format';
import type { PulleyFig } from '@/content/types';
import { MomentumDrawing, useMomentumTime } from './MomentumDrawing';
import { Cord, Note, Vector, Rail, Trolley, Wheel, useRig, type Clip } from './forces/Studio';
import { trolleyRun } from './forces/rig';

export const PULLEY_VB = { w: 340, h: 230 };
export const pulleyPlays = (fig: PulleyFig) => fig.play === true;

export function pulleyParams(fig: PulleyFig, live?: number): string {
  if (live !== undefined) {
    const x = trolleyRun(fig, live);
    if (fig.at === 'landed') return `Before landing: a = ${fixed(x.a, 2)} m/s²`;
    return `a ${fixed(x.a, 2)} m/s² · T ${fixed(x.T, 2)} N`;
  }
  // Still frames already carry both masses directly over the objects.
  return fig.play ? `trolley ${fixed(fig.trolley, 2)} kg, hanger ${fixed(fig.hanging, 2)} kg` : '';
}

const K = 144; // same displacement scale along the bench and down the shaft
const START = 52, BED = 93, EYE = BED - 27, WHEEL = 259, DROP = WHEEL + 14;
const FLOOR = 211;

export function PulleyFigure({ fig, live, playing, still, setEnded }: Clip & { fig: PulleyFig; live?: number }) {
  const { p, m, violet, shade, aqua, sea, light, black } = useRig();
  const run = trolleyRun(fig, live);
  const moving = pulleyPlays(fig);
  const t = useMomentumTime(playing && moving, 2 * run.end, `${run.m}:${fig.at}:${moving}`, setEnded);
  const now = moving ? still ? run.end : t / 2 : fig.at === 'landed' ? run.end : 0;
  const s = run.at(now);
  const x = START + s.s * K;
  const base = FLOOR - Math.max(0, fig.drop - s.s) * K;
  const marks = Array.from({ length: Math.floor((now + 1e-8) * 10) + 1 }, (_, i) => i * 0.1);
  const until = FLOOR - fig.drop * K;
  const extra = Math.max(0, s.s - fig.drop) * K;
  const cord = `M${x + 38} ${EYE} H${WHEEL} a14 14 0 0 1 14 14` +
    (extra ? ` C${DROP} 117 ${DROP + Math.sqrt(extra * 46)} 147 ${DROP} ${base - 34}` : ` V${base - 34}`);
  const artwork = (
    <G>
      <Path d="M30 100 V211 M217 100 V211" stroke={m.metalSide} strokeWidth={12} />
      <Path d="M29 100 V211 M214 100 V211" stroke={p.drawFill} strokeWidth={4} />
      <Rail x={9} y={BED} w={226} />
      <Rail x={9} y={FLOOR} w={316} />
      <Path d="M228 96 L259 80" stroke={m.metalSide} strokeWidth={10} />
      <Wheel x={WHEEL} y={EYE + 14} r={13} roll={Math.min(fig.drop, s.s) * K / 14 * 180 / Math.PI} />
      <Cord d={cord} width={3} />
      <Trolley x={x} y={BED} roll={s.s * K / 9 * 180 / Math.PI}>
        <Rect x={-23} y={-40} width={46} height={19} rx={4} fill={shade} />
        <Note x={0} y={-25} ink={light}>M</Note>
      </Trolley>
      <G transform={`translate(${DROP} ${base})`}>
        <Circle cy={-35} r={5} stroke={p.draw} strokeWidth={2.6} fill="none" />
        {live !== undefined && fig.at === 'landed' ?
          <G>
            <Path d="M0 -31 V-6" stroke={p.draw} strokeWidth={4} />
            {/* Add the second slug above the first: the drop and string length stay fixed. */}
            {Array.from({ length: Math.round(run.m / fig.hanging) }, (_, i) =>
              <G key={i} transform={`translate(0 ${-16 * i})`}>
                <Rect x={-22} y={-15} width={44} height={15} rx={4} fill={sea} />
                <Rect x={-22} y={-15} width={44} height={11} rx={4} fill={aqua} />
                <Path d="M-17 -12 h29" stroke={light} strokeWidth={2} opacity={0.65} />
              </G>)}
          </G> :
          <G>
            <Rect x={-18} y={-31} width={36} height={31} rx={5} fill={sea} />
            <Rect x={-18} y={-31} width={36} height={27} rx={5} fill={aqua} />
            <Path d="M-14 -28 h26" stroke={light} strokeWidth={2} opacity={0.65} />
            <Note x={0} y={-12} ink={black}>m</Note>
          </G>}
      </G>
      {moving ? (
        <G>
          {live === undefined && <Note x={13} y={29} anchor="start" size={18}>{`${fixed(now, 2)} s`}</Note>}
          <Note primary x={329} y={29} anchor="end" ink={violet.text}>{`${fixed(s.v, 2)} m/s →`}</Note>
          <Path d="M48 128 H203" stroke={p.lineStrong} strokeWidth={2} />
          {now >= run.tLand && <Path d={`M${START + K * fig.drop} 117 V139`} stroke={p.label} strokeDasharray="3 3" strokeWidth={2} />}
          {marks.map(u => <Circle key={u} cx={START + K * run.at(u).s} cy={128}
            r={u > run.tLand ? 3.6 : 3.3} fill={u > run.tLand ? p.ink : violet.main} />)}
          {live === undefined && <Note x={126} y={159} size={17} ink={p.label}>Every 0.10 s</Note>}
          <Note primary x={126} y={191} ink={p.ink}>{s.landed ? 'Slack string' : 'Taut string'}</Note>
        </G>
      ) : (
        <G>
          <Note primary x={START} y={30}>{`${fixed(fig.trolley, 2)} kg`}</Note>
          <Note primary x={DROP + 8} y={30}>{`${fixed(run.m, 2)} kg`}</Note>
          {fig.accel && <Note primary x={161} y={30} ink={violet.text}>{fig.accel === 'shown' ? `${fixed(run.a, 2)} m/s²` : 'a = ?'}</Note>}
          {fig.forces && !s.landed && (
            <G>
              <Vector x1={x + 38} y1={EYE} x2={x + 38 + 25 * run.T} y2={EYE} color={p.force} />
              <Note x={128} y={EYE - 10} anchor="start" ink={p.forceText}>{fig.tension === 'shown' ? `${fixed(run.T, 2)} N` : fig.tension ? 'T ?' : 'T'}</Note>
              <Vector x1={DROP} y1={base - 33} x2={DROP} y2={base - 33 - 25 * run.T} color={p.force} />
              <Note x={DROP + 22} y={base - 44} size={21} ink={p.forceText}>T</Note>
              <Vector x1={DROP} y1={base - 3} x2={DROP} y2={base - 3 + 25 * run.W} color={p.force} />
              <Note x={DROP + 22} y={base + 39} size={21} ink={p.forceText}>W</Note>
            </G>
          )}
          <Path d={`M242 ${until} h8 m-4 0 V211 m-4 0 h8`} stroke={p.label} strokeWidth={1.6} fill="none" />
          <Note primary x={221} y={179} anchor="end" ink={p.label}>{`${fixed(fig.drop, 2)} m drop`}</Note>
        </G>
      )}
    </G>
  );
  if (live === undefined) return artwork;
  const description = `Trolley ${fig.trolley} kilograms, hanger ${run.m} kilograms. Acceleration before landing ${fixed(run.a, 2)} metres per second squared. After landing the dots are equally spaced.`;
  return <MomentumDrawing description={description}>{artwork}</MomentumDrawing>;
}
