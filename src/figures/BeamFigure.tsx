// FIG: a plank on one pivot (it can tip) or on two trestles, with people and boxes standing on it.
// Downward loads, the weight of the plank at its middle, and any supplied
// support pushes act on the same board. Only known magnitudes set the scale.
// On a single pivot the totals of the clockwise and anticlockwise moments come from src/physics/moments;
// if they differ the plank tips until its low end rests on the ground, and it lies level once they match.
import { Circle, G as Group, Line, Path } from 'react-native-svg';
import { momentsAbout, senseTotals, type Load } from '@/physics/moments';
import { fixed } from '@/physics/format';
import type { BeamFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { STILL, useTween, type DrawClock } from './anim';
import { CgMark, ForceArrow } from './draw';
import { Bearing, Label, Plank, Stand } from './momentum/LabKit';
import { Cargo, Student } from './momentum/BeamLoads';
import type { TapProps, TapTarget } from './Sheet';
import { TurnArc } from './turning';
import { Dim, stage, TapBoxes } from './kit';
import { beamRange, beamScene, BEAM_STUB, candidateBoxes, BEAM_VB } from './beam-scene';
import { MomentumDrawing } from './MomentumDrawing';

export { BEAM_VB, beamViewBox } from './beam-scene';

const PEN = { ground: [0, 0.25], beam: [0.2, 0.45], loads: [0.4, 0.75], forces: [0.72, 0.88], marks: [0.85, 0.98] } as const;
const THICK = 17;
const PERSON_CG_UP = 46;
const BOX = { w: 37, h: 27 };

/** A low pivot allows a small visible tilt; tall supports leave the arm dimensions clear. */
const supportHeight = (fig: BeamFig) => fig.supports.length > 1 ? 31 : fig.weight !== undefined ? 50 : 14;

/** The angle the plank rests at (screen anticlockwise +): level when the moments about the pivot match. */
function tiltOf(fig: BeamFig, all: Load[]): number {
  if (fig.supports.length !== 1) return 0;
  const pivot = fig.supports[0];
  const m = momentsAbout(all, pivot);
  if (Math.abs(m) < 1e-6) return 0;
  // anticlockwise: the left end goes down until it rests on the ground
  const reach = (m > 0 ? pivot : fig.L - pivot) * beamRange(fig).k;
  return Math.sign(m) * Math.asin(Math.min(1, supportHeight(fig) / reach));
}

export function beamTargets(fig: BeamFig): TapTarget[] {
  return candidateBoxes(fig);
}

type Props = { fig: BeamFig; live?: number; tap?: TapProps; still?: boolean; clock?: DrawClock };

export function BeamFigure({ fig, live, tap, still = false, clock = STILL }: Props) {
  const { palette: p } = useTheme();
  const { x0: X0, x1: X1, k, midY } = beamRange(fig);
  const { reveal, pivot, loads, all, pushes, scale, directionsOnly, description } = beamScene(fig, live);
  const schematic = fig.answer === 'afterCheck' && loads.some((l) => l.asked === 'at');
  // A placement trial previews the learner's position, not whether it balances.
  const setting = loads.some(l => l.slide && l.asked === 'at');
  const rest = schematic || setting ? 0 : tiltOf(fig, all);
  const moving = useTween(rest);
  // A fixed comparison must not inherit the previous tilt, and an unknown
  // position is not a physical trial. Animate only the live/revealed plank.
  const tilt = still || schematic || setting ? rest : moving;
  const pivotX = X0 + fig.supports[0] * k;
  const apex = midY + THICK / 2; // The support touches the underside of the plank.
  const GROUND = apex + supportHeight(fig);
  const targets = beamTargets(fig);
  const alone = pivot && !loads.length && fig.weight !== undefined;
  const foundCentre = fig.candidates && tap?.marks?.middle === 'right';
  const centreX = X0 + fig.L / 2 * k;
  const stacked = pivot && loads.length > 2;
  // Keep the short 1 m painter spans and the full plank length on separate
  // baselines. Text above the short line leaves both ticks visible.
  const dim = (from: number, to: number, text: string | undefined, row = 0, strong = false) => {
    const a = onPlank(Math.min(from, to))[0];
    const b = onPlank(Math.max(from, to))[0];
    const gap = stacked ? 28 : alone || fig.weight === undefined ? 20 : 8;
    const y = pivot ? GROUND + gap + row * 32 : row ? 241 : 221;
    if (b - a < 0.1) return null;
    const narrow = text && b - a < 90;
    return (
      <Group key={`${from}-${to}`}>
        <Dim a={[a, y]} b={[b, y]} strong={strong} />
        {/* Nested distances stay above their own rule: the shorter arm
            must never drop into the next one's number. */}
        {text && <Label x={Math.max(34, Math.min(306, (a + b) / 2))} y={y + (narrow && pivot && !stacked ? 17 : -7)}
          text={text} color={p.ink} size={narrow ? 16 : 19} />}
      </Group>
    );
  };

  // a point on the plank's centre line, `along` metres from its left end, with the plank at its tilt
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  const onPlank = (along: number, up = 0): [number, number] => {
    if (!pivot) return [X0 + along * k, midY - up];
    const d = (along - fig.supports[0]) * k;
    return [pivotX + d * c - up * s, midY - d * s - up * c];
  };
  const totals = pivot ? senseTotals(all, fig.supports[0]) : null;
  const balanced = totals !== null && Math.abs(totals.clockwise - totals.anticlockwise) < 1e-6 && Math.abs(tilt) < 0.0001;
  const showTotals = fig.moments && fig.answer !== 'afterCheck' && totals !== null;
  const summary = showTotals && totals
    ? ` Anticlockwise ${fixed(totals.anticlockwise, 0)} N m. Clockwise ${fixed(totals.clockwise, 0)} N m.` : '';

  return (
    <MomentumDrawing description={description + summary + (foundCentre ? ' Beam weight acts down through the middle.' : '')}>
      {stage(clock,
        PEN.ground,
        <Group>
          {fig.supports.map(at =>
            <Stand key={at} x={X0 + at * k} top={apex} base={GROUND} trestle={!pivot} />)}
        </Group>,
      )}

      {stage(clock,
        PEN.beam,
        <Group transform={`rotate(${(-tilt * 180) / Math.PI} ${pivotX} ${midY})`}>
          <Plank x={X0} y={midY} width={X1 - X0} thickness={THICK} />
          {pivot && !fig.candidates && <Bearing x={pivotX} y={midY} r={7} />}
        </Group>,
      )}

      {fig.candidates && <TapBoxes targets={targets} tap={tap} />}

      {/* the loads in order take the two body colours in turn */}
      {stage(clock,
        PEN.loads,
        <Group>
          {loads.map((l, i) => {
            const [x, y] = onPlank(l.at, THICK / 2);
            const who = i % 2 === 1 ? 'B' : 'A';
            const seated = l.id === 'bruno' || l.id === 'sana';
            return l.look === 'person' ? (
              <Group key={l.id}>
                <Student x={x} y={y} tone={who} seated={seated} painter={l.id === 'painter'} />
                {l.name && <Label x={fig.candidates ? x + 24 : Math.max(28, Math.min(310, x))} y={y - (fig.candidates ? 65 : seated ? 71 : 91)}
                  anchor={fig.candidates ? 'start' : 'middle'} text={l.name[0] + l.name.slice(1).toLowerCase()} color={p.label} size={15} />}
              </Group>
            ) : (
              <Group key={l.id} transform={`rotate(${(-tilt * 180) / Math.PI} ${x} ${y})`}>
                <Cargo x={x} y={y} width={BOX.w} />
              </Group>
            );
          })}
        </Group>,
      )}

      {stage(clock,
        PEN.forces,
        <Group>
          {/* The weight belongs to the plank. It acts through the support on the
              unladen beam; the support behind it must not hide that vertical. */}
          {fig.weight !== undefined && !fig.candidates && (() => {
            const [x, y] = onPlank(fig.L / 2);
            const len = directionsOnly ? 24 : fig.weight * scale;
            const label = directionsOnly ? 'Plank weight' : `${fixed(fig.weight, 0)} N`;
            return (
              <Group>
                {alone && (
                  <Group>
                    <Label x={x} y={95} text="Centre of gravity" color={p.ink} size={21} />
                    <Line x1={x} y1={105} x2={x} y2={y - 11} stroke={p.label} strokeDasharray="3 4" strokeWidth={stroke.thin} />
                    <Line x1={x} y1={y} x2={x} y2={y + len} stroke={p.paper} strokeWidth={7} />
                  </Group>
                )}
                <ForceArrow x1={x} y1={y} x2={x} y2={y + len} color={p.force} />
                <CgMark x={x} y={y} color={p.draw} />
                <Label x={x + (alone ? 25 : 11)} y={y + Math.max(len - 4, 21)} text={label} color={p.forceText} size={14} anchor="start" />
              </Group>
            );
          })()}
          {foundCentre && <Group>
            <Label x={centreX} y={38} text="Beam weight" color={p.forceText} size={20} />
            <ForceArrow x1={centreX} y1={47} x2={centreX} y2={midY - 16} color={p.force} width={3} />
          </Group>}
          {fig.candidates &&
            targets.map((t) => {
              const x = t.x + t.w / 2;
              const mark = tap?.marks?.[t.id];
              const selected = tap?.selected === t.id;
              const color = mark === 'right' ? p.ok : mark === 'wrong' ? p.bad : selected ? p.select : p.ink;
              return (
                <Group key={t.id}>
                  <Circle cx={x} cy={midY} r={12} fill={p.paper} stroke={color} strokeWidth={stroke.body} />
                  {mark ? (
                    <Path d={mark === 'right' ? `M${x - 5},${midY} l3,3 l7,-7` : `M${x - 4},${midY - 4} l8,8 m-8,0 l8,-8`}
                      stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  ) : selected ? <Circle cx={x} cy={midY} r={5} fill={color} /> : null}
                </Group>
              );
            })}
          {/* A painter standing still presses on the top face, directly
              above the measured distance. Other loads act along their centres. */}
          {loads.map((l) => {
            const [x, top] = onPlank(l.at, THICK / 2);
            const unknown = l.asked === 'W' && !reveal;
            const len = directionsOnly ? 32 : unknown ? BEAM_STUB : l.W * scale;
            const y = top - (pivot ? l.look === 'person' ? (l.id === 'zoe' ? PERSON_CG_UP : 35) : BOX.h / 2 : len);
            const label = unknown ? 'W = ?' : `${fixed(l.W, 0)} N`;
            const outer = l.id === 'bruno' || l.id === 'sana' || x > 260 || (l.at < fig.supports[0] && x > 78);
            const box = l.look === 'box';
            return (
              <Group key={l.id}>
                <Line x1={x} y1={y} x2={x} y2={y + len - 4} stroke={p.paper} strokeWidth={6} opacity={.88} />
                <ForceArrow x1={x} y1={y} x2={x} y2={y + len} color={p.force} dashed={unknown} />
                <Circle cx={x} cy={y} r={2.6} fill={p.force} />
                {!directionsOnly && (
                  <Label x={box ? x : x + (outer ? -18 : 23)} y={box ? y - 22 : y + len / 2 + 3} text={label}
                    color={p.forceText} size={x < 78 || x > 265 ? 16 : 19} anchor={box ? 'middle' : outer ? 'end' : 'start'} />
                )}
              </Group>
            );
          })}
          {pushes.map(({ at, label, unknown, length }, i) => {
            const [x, y] = onPlank(at, -THICK / 2);
            return (
              <Group key={at}>
                <ForceArrow x1={x} y1={y} x2={x} y2={y - length} color={p.force} dashed={unknown} />
                <Line x1={x} y1={34} x2={x} y2={y - length - 9} stroke={p.label} strokeWidth={stroke.hair} strokeDasharray="2 4" />
                <Label x={i ? 330 : 10} y={23} text={label} color={p.forceText} size={20} anchor={i ? 'end' : 'start'} />
              </Group>
            );
          })}
          {pushes.some((s) => s.unknown) && (
            <Label x={170} y={42} text={directionsOnly ? 'Forces not to scale' : 'Dashed pushes not to scale'} color={p.label} size={14} />
          )}
          {setting && live === 0 && <Label x={210} y={GROUND + 24} text="0 m" color={p.label} />}
          {schematic && <Label x={170} y={25} text="Position not to scale" color={p.label} size={14} />}
        </Group>,
      )}

      {stage(clock,
        PEN.marks,
        <Group>
          {/* distances along the plank: from the pivot on a pivot, from the left end on trestles */}
          {!fig.candidates && !directionsOnly && loads.map((l) => {
            const from = pivot ? fig.supports[0] : 0;
            const d = Math.abs(l.at - from);
            const text = l.asked === 'at' && !reveal && !l.slide ? 'x = ?' : `${fixed(d, 2)} m`;
            // a farther load on the same side gets its dimension a row lower
            const row = loads.filter((o) => o !== l && Math.sign(o.at - from) === Math.sign(l.at - from) && Math.abs(o.at - from) < d).length;
            return dim(from, l.at, d > 0.01 ? text : undefined, row, l.asked === 'at' && reveal);
          })}
          {!pivot && !directionsOnly && dim(0, fig.L, `${fixed(fig.L, 1)} m`, 1)}
          {pivot && fig.weight !== undefined && Math.abs(fig.L / 2 - fig.supports[0]) > 0.01 && !fig.candidates && (
            dim(fig.L / 2, fig.supports[0], `${fixed(Math.abs(fig.L / 2 - fig.supports[0]), 2)} m`)
          )}
          {alone && (
            <Group>
              {dim(0, fig.L / 2, `${fixed(fig.L / 2, 1)} m`)}
              {dim(fig.L / 2, fig.L, `${fixed(fig.L / 2, 1)} m`)}
            </Group>
          )}
          {pivot && fig.candidates && (
            <Group>
              {dim(0, fig.supports[0], `${fixed(fig.supports[0], 1)} m`)}
              {dim(fig.supports[0], fig.L, `${fixed(fig.L - fig.supports[0], 1)} m`)}
            </Group>
          )}
          {showTotals && totals && (
            <Group>
              <TurnArc cx={X0 + 9} cy={14} r={8} from={-30} sweep={-240} color={p.ink} width={1.6} />
              <Label x={X0 + 24} y={18} text={`anticlockwise ${fixed(totals.anticlockwise, 0)} N m`} color={p.ink} size={15} anchor="start" />
              {/* clockwise on a second row: with readable labels the two totals no longer fit side by side */}
              <TurnArc cx={X1 - 9} cy={35} r={8} from={-150} sweep={240} color={p.ink} width={1.6} />
              <Label x={X1 - 24} y={39} text={`clockwise ${fixed(totals.clockwise, 0)} N m`} color={p.ink} size={15} anchor="end" />
              {balanced && <Label x={(X0 + X1) / 2} y={67} text="Balanced" color={p.ink} size={20} />}
            </Group>
          )}
        </Group>,
      )}
    </MomentumDrawing>
  );
}
