// FIG: a glass tank of water with a toy boat and a steel block (src/physics/fluids), seen from the side.
// The boat is a flat-topped pontoon: its draft is the water it displaces ÷ its footprint, its own mass plus the block's
// while the block is on deck, ÷ ρ(water). The level is (the water + everything displaced) ÷ the tank's base.
// After the revisit's Check the block is lifted off the deck (the boat rises), dropped over the side and sinks to the
// bottom; every frame the level is solved from the volume under the surface, so it falls by the model.
// On the explore screen the slider sets the block's density: the same mass, so its size follows V = m ÷ ρ; the level
// while it was on board is dashed and the fall is written. The recap shows two tanks side by side.
import { Platform } from 'react-native';
import { Circle, Ellipse, G as Group, Line, Path, Rect } from 'react-native-svg';
import { fixed, sig } from '@/physics/format';
import type { TankFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { levelColors } from '@/theme/tokens';
import { STILL, type DrawClock } from './anim';
import { Block, Glass, LabLabel, Meniscus, Water, useFluidClip, type Clip } from './FluidMaterials';
import { Dim, stage } from './kit';
import { diagramLabel, HULL, levelOf, tankNumbers } from './fluids-layout';
import { densityDrop, densityPoseAt, type DensityPose } from './tank-motion';

export { tankNumbers } from './fluids-layout';

export const TANK_VB = { w: 340, h: 251 };

const PEN = { ground: [0, 0.25], tank: [0.1, 0.5], water: [0.35, 0.65], boat: [0.5, 0.8], labels: [0.75, 0.98] } as const;
const FLOOR = 218; // the tank's inside bottom
const TANK_H = 20; // cm

/** The block's place: on the deck (it rides on the boat), or in cm from the tank's inside left wall and above its floor. */
type Spot = 'deck' | { x: number; y: number };
type State = { carried: number; block: Spot }; // carried: 0 to 1, how much of the block's weight the boat holds

type Num = ReturnType<typeof tankNumbers>;

/** The boat's draft (cm) and the height of its deck above the floor (cm) for a level L. */
function boatAt(n: Num, carried: number, L: number) {
  const draft = (n.boatOnly + carried * (n.withBlock - n.boatOnly)) / HULL.foot;
  return { draft, deck: L - draft + HULL.h };
}

export const tankPlays = (fig: TankFig): boolean => fig.drop === true;

export function tankParams(fig: TankFig, live?: number): string {
  if (fig.compare) return 'Water displaced due to the block';
  if (live !== undefined) return `block ${fig.block.m} kg, boat ${fixed(fig.boat, 2)} kg`;
  return `steel ${fig.block.m} kg, ${fig.block.rho} kg m⁻³`;
}

type Props = Clip & { fig: TankFig; live?: number; clock?: DrawClock };

export function TankFigure({ fig, live, playing, still, setEnded, clock = STILL }: Props) {
  const n = tankNumbers(fig, live);
  const t = useFluidClip({ playing: playing && !clock.on, still, setEnded }, 'drop', tankPlays(fig) ? densityDrop.end : 0);
  const resting = { carried: 0, block: { x: n.floorX, y: n.blockY } };
  if (fig.compare) {
    const k = 5.72;
    const onBoard = `${sig(n.withBlock - n.boatOnly)} cm³`;
    const inWater = `${sig(n.V)} cm³`;
    const title = n.neutral ? 'Suspended' : 'On the bottom';
    const label = `Water displaced due to the block: on board, ${onBoard}, level ${fixed(n.onBoard, 2)} cm. ${title}, ${inWater}, level ${fixed(n.onBottom, 2)} cm.`;
    return (
      <Group {...diagramLabel(Platform.OS, label)}>
        <TankScene n={n} k={k} x0={18} state={{ carried: 1, block: 'deck' }} clock={clock} title="On board" note={onBoard} />
        <TankScene n={n} k={k} x0={181} state={resting} clock={clock} title={title} note={inWater} levels />
      </Group>
    );
  }
  const dropped = fig.drop === true && t >= densityDrop.end;
  const state: State = fig.at === 'bottom' || dropped ? resting : { carried: 1, block: 'deck' };
  // Only the in-flight legacy clip uses the shared contact-respecting pose.
  // Static, neutral, comparison, and reduced/finished frames keep their established path.
  const dropPose = fig.drop === true && !dropped && t > densityDrop.liftAt ? densityPoseAt(n, t) : undefined;
  const level = dropPose?.level ?? levelOf(n, state.carried, state.block === 'deck' ? Infinity : state.block.y);
  const status = dropPose
    ? t <= densityDrop.clearAt ? 'Lifting' : dropPose.blockY >= level ? 'In the air' : 'Sinking'
    : state.block === 'deck' ? 'On board' : state.block.y >= level ? 'In the air' : 'Sinking';
  const levels = fig.levels || dropped;
  const { title, rows } = readings(fig, n, levels, level, status);
  const values = rows.map(([key, val]) => `${key}: ${val.startsWith('?') ? 'hidden' : val}`).join('. ');
  const setup = levels ? (n.neutral ? 'Block suspended under water.' : 'Block resting on the bottom.')
    : !dropPose && state.block === 'deck' ? 'Floating boat and block.' : 'The boat floats. Block:';
  const label = `${setup} ${title}. ${values}.`;
  return (
    <Group {...diagramLabel(Platform.OS, label)}>
      <TankScene n={n} k={8.15} x0={35} state={state} dropPose={dropPose} clock={clock} levels={levels} ruler />
      {stage(clock, PEN.labels, <Panel title={title} rows={rows} waterY={FLOOR - level * 8.15} />)}
    </Group>
  );
}

/** One tank at `k` viewBox units per cm, its inside left wall at `x0`. */
function TankScene({ n, k, x0, state, dropPose, clock, levels, ruler, title, note }: { n: Num; k: number; x0: number; state: State; dropPose?: DensityPose; clock: DrawClock; levels?: boolean; ruler?: boolean; title?: string; note?: string }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const X = (cm: number) => x0 + cm * k;
  const Y = (cm: number) => FLOOR - cm * k;
  const w = n.width * k;
  const top = Y(TANK_H);
  const onDeck = state.block === 'deck';
  const L = dropPose?.level ?? levelOf(n, state.carried, onDeck ? Infinity : (state.block as { y: number }).y);
  const deck = dropPose?.deck ?? boatAt(n, state.carried, L).deck;
  const bx = dropPose?.blockX ?? (onDeck ? n.boatX + 1.2 : (state.block as { x: number }).x);
  const by = dropPose?.blockY ?? (onDeck ? deck : (state.block as { y: number }).y);
  const touchingDeck = dropPose ? bx === n.boatX + 1.2 && by === deck : onDeck;
  const oldLevel = n.onBoard;
  const sameLevel = levels && Math.abs(oldLevel - L) < 1e-8;
  const water = { x: x0, w, bottom: FLOOR, surface: Y(L) };
  const xl = X(bx) - n.bw * k / 2;
  const bTop = Y(by + n.bh);
  return (
    <Group>
      {stage(clock, PEN.ground, <Line x1={x0 - 8} y1={FLOOR + 6} x2={x0 + w + 9} y2={FLOOR + 6} stroke={p.lineStrong} strokeWidth={2} />)}
      {stage(clock, PEN.water, <Water {...water} />)}
      {stage(clock, PEN.boat,
        <Group>
          <Pontoon x={X(n.boatX - HULL.len / 2)} y={Y(deck)} w={HULL.len * k} h={HULL.h * k} />
          <Ellipse cx={X(bx) + 1} cy={touchingDeck ? Y(by) : FLOOR - 2} rx={n.bw * k * 0.53} ry={2}
            fill={p.ink} opacity={touchingDeck || by < 0.1 ? 0.25 : 0.06} />
          <Block x={xl} y={bTop} w={n.bw * k} h={n.bh * k} />
        </Group>,
      )}
      {stage(clock, PEN.water,
        <Group>
          <Meniscus {...water} />
          {/* The moving tick reads the FRONT meniscus, never the reflection. */}
          <Path d={`M${x0 + w} ${Y(L)} l8 -5 v10Z`} fill={c.text} />
        </Group>,
      )}
      {stage(clock, PEN.tank,
        <Group>
          <Glass {...water} top={top} />
          {ruler && <TankRuler x={x0 - 5} k={k} />}
        </Group>,
      )}
      {levels &&
        stage(clock,
          PEN.labels,
          <Group>
            <Line x1={x0 - 2} y1={Y(oldLevel)} x2={x0 + w + 2} y2={Y(oldLevel)} stroke={p.ink} strokeWidth={1.6} strokeDasharray="5 3" />
            {!sameLevel && <Dim a={[x0 + w + 10, Y(oldLevel)]} b={[x0 + w + 10, Y(L)]} />}
          </Group>,
        )}
      {title &&
        stage(clock,
          PEN.labels,
          <Group>
            <LabLabel x={x0 + w / 2} y={39} text={title} color={p.label} size={18} />
            <LabLabel x={x0 + w / 2} y={71} text={note ?? ''} color={c.text} size={26} strong />
            <LabLabel x={x0 + w / 2} y={FLOOR + 27} text={`${fixed(L, 2)} cm`} color={p.ink} size={22} strong />
          </Group>,
        )}
    </Group>
  );
}

/** The loaded draft is defined by a rectangular pontoon. Keep its sides
 * vertical: a decorative raked bow would change the submerged cross-section. */
function Pontoon({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const { material: m, palette: p, dark } = useTheme();
  const light = dark ? p.ink : p.page;
  return <Group x={x} y={y} scale={w / 100}>
    <Rect y={1} width={100} height={h * 100 / w - 1} rx={2} fill={m.wood} stroke={p.draw} strokeWidth={1.8} />
    <Path d="M1 1 H99 V56 H91 V7 H1Z" fill={m.woodSide} />
    <Rect x={-2} y={-1} width={104} height={5} rx={2} fill={m.rubber} stroke={p.draw} strokeWidth={1} />
    <Rect x={1} y={5} width={98} height={2} fill={light} opacity={0.75} />
    <Path d="M0 47 H100 V56 H0Z" fill={m.rubber} opacity={0.72} />
    {[18, 50, 82].map(cx => <Group key={cx}>
      <Circle cx={cx} cy={24} r={6} fill={m.rubber} stroke={light} strokeWidth={1.4} />
      <Circle cx={cx - 1} cy={22} r={2.2} fill={m.waterLine} />
    </Group>)}
    <Path d="M8 0 V-19 H31 L37 0Z" fill={m.metal} stroke={p.draw} strokeWidth={1.5} />
    <Path d="M4 -20 H34 M12 -13 H18 M21 -13 H28" fill="none" stroke={p.draw} strokeWidth={5} strokeLinecap="round" />
    <Path d="M14 -22 V-37" stroke={p.draw} strokeWidth={2} />
    <Path d="M14 -37 l13 4 l-13 4Z" fill={m.woodSide} stroke={p.draw} strokeWidth={1} />
  </Group>;
}

/** A cm scale outside the left wall. */
function TankRuler({ x, k }: { x: number; k: number }) {
  const { palette: p } = useTheme();
  return <Group>
    <LabLabel x={x + 5} y={FLOOR - TANK_H * k - 20} text="cm" color={p.label} size={16} anchor="end" />
    <Path d={Array.from({ length: TANK_H + 1 }, (_, c) => `M${x} ${FLOOR - c * k} h${c % 5 === 0 ? -6 : -3}`).join(' ')}
      stroke={p.label} strokeWidth={1.5} />
    {[0, 10, 20].map(c => <LabLabel key={c} x={x - 8} y={FLOOR - c * k + 5} color={p.label}
      size={16} anchor="end" text={String(c)} />)}
  </Group>;
}

type Reading = [string, string, ('dashed' | 'solid')?];

function readings(fig: TankFig, n: Num, levels: boolean, level: number, status: string): { title: string; rows: Reading[] } {
  if (fig.pushed) {
    const shown = fig.pushed === 'shown';
    return { title: 'Displaced', rows: [
      ['Boat', `${sig(n.boatOnly)} cm³`],
      ['Block adds', shown ? `${sig(n.withBlock - n.boatOnly)} cm³` : '? cm³'],
      ['Total', shown ? `${sig(n.withBlock)} cm³` : '? cm³'],
    ] };
  }
  if (levels) {
    const rows: Reading[] = [
      ['Before', `${fixed(n.onBoard, 2)} cm`, 'dashed'],
      ['After', `${fixed(n.onBottom, 2)} cm`, 'solid'],
      ['Fall', `${fixed(n.onBoard - n.onBottom, 2)} cm`],
    ];
    if (fig.levels) rows.push(['Block', `${sig(n.V)} cm³`]);
    return { title: n.neutral ? 'Neutral' : 'On bottom', rows };
  }
  return { title: status, rows: [
    ['Level', `${fixed(level, 2)} cm`],
    ['Boat', `${fixed(fig.boat, 2)} kg`],
    ['Base', `${sig(n.area)} cm²`],
  ] };
}

function Panel({ title, rows, waterY }: ReturnType<typeof readings> & { waterY: number }) {
  const { palette: p, level } = useTheme();
  const x = 250;
  const c = level(levelColors.fluids);
  const four = rows.length === 4;
  const liveLevel = rows[0][0] === 'Level';
  const display = liveLevel ? rows.slice(0, 1) : rows;
  // Put the unit with each label rather than squeeze it next to the number.
  // The actual waterline calls out the single measured level.
  return (
    <Group>
      <LabLabel x={x} y={19} text={title} strong color={c.text} size={16} anchor="start" />
      {display.map(([name, value], i) => {
        const y = liveLevel ? waterY - 23 : four ? 42 + i * 56 : 53 + i * 65;
        const split = value.lastIndexOf(' ');
        const reading = value.slice(0, split);
        const unit = value.slice(split + 1);
        const heading = name === 'Block adds' ? 'Load' : name;
        const emphasis = i === 0 || name === 'After' || name === 'Fall' || name === 'Block adds';
        return (
          <Group key={name}>
            {/* The settled 'Before (cm)' heading needs one character of right-edge clearance on short large-text phones. */}
            <LabLabel x={name === 'Before' ? 240 : x} y={y} text={`${heading} (${unit})`} color={p.label} size={16} anchor="start" />
            <LabLabel x={x} y={y + 32} text={reading} color={emphasis ? c.text : p.ink} size={25} strong anchor="start" />
          </Group>
        );
      })}
    </Group>
  );
}
