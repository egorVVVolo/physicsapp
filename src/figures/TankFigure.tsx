// FIG: a glass tank of water with a toy boat and a steel block (src/physics/fluids), seen from the side.
// The boat is a flat-topped pontoon: its draft is the water it displaces ÷ its footprint, its own mass plus the block's
// while the block is on deck, ÷ ρ(water). The level is (the water + everything displaced) ÷ the tank's base.
// After the revisit's Check the block is lifted off the deck (the boat rises), dropped over the side and sinks to the
// bottom; every frame the level is solved from the volume under the surface, so it falls by the model.
// On the explore screen the slider sets the block's density: the same mass, so its size follows V = m ÷ ρ; the level
// while it was on board is dashed and the fall is written. The recap shows two tanks side by side.
import { useContext, useState } from 'react';
import { Platform } from 'react-native';
import { G as Group, Line, Path, Rect } from 'react-native-svg';
import { fixed, sig } from '@/physics/format';
import type { TankFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/parts';
import { phaseOf, STILL, useLoopTime, type DrawClock } from './anim';
import { Hatch, MonoLabel, SheetMinText } from './draw';
import { Dim, Ruler, stage, type RulerTick } from './kit';
import { diagramLabel, HULL, levelOf, tankNumbers } from './fluids-layout';

export { tankNumbers } from './fluids-layout';

export const TANK_VB = { w: 340, h: 230 };

const PEN = { ground: [0, 0.25], tank: [0.1, 0.5], water: [0.35, 0.65], boat: [0.5, 0.8], labels: [0.75, 0.98] } as const;
const FLOOR = 204; // the tank's inside bottom
const TANK_H = 20; // cm
const DROP = { lift: [0.3, 0.6], fall: [0.95, 1.1], end: 2.05 } as const; // s: lifted off the deck, then into the water
const HOLD = 1.8;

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

type Props = { fig: TankFig; live?: number; playing: boolean; clock?: DrawClock };

export function TankFigure({ fig, live, playing, clock = STILL }: Props) {
  const reduced = useReducedMotionPref();
  const n = tankNumbers(fig, live);
  const compact = useContext(SheetMinText) > 0;
  const [startedStill] = useState(!playing);
  const t = useLoopTime(tankPlays(fig) && !reduced && playing && !clock.on, DROP.end, fig.drop, HOLD);
  const resting = { carried: 0, block: { x: n.floorX, y: n.blockY } };
  if (fig.compare) {
    const k = 5.4;
    const onBoard = `${sig(n.withBlock - n.boatOnly)} cm³`;
    const inWater = `${sig(n.V)} cm³`;
    const title = n.neutral ? 'Suspended' : 'On the bottom';
    const label = `Water displaced due to the block: on board, ${onBoard}, level ${fixed(n.onBoard, 2)} cm. ${title}, ${inWater}, level ${fixed(n.onBottom, 2)} cm.`;
    return (
      <Group {...diagramLabel(Platform.OS, label)}>
        <TankScene n={n} k={k} x0={18} state={{ carried: 1, block: 'deck' }} clock={clock} title="On board" note={onBoard} />
        <TankScene n={n} k={k} x0={184} state={resting} clock={clock} title={title} note={inWater} levels />
      </Group>
    );
  }
  // A static gallery or reminder shows the settled level. A user pause holds the current frame.
  const still = reduced || compact || (startedStill && !playing && t === 0);
  const dropped = fig.drop === true && (still || t >= DROP.end);
  let state: State = fig.at === 'bottom' || dropped ? resting : { carried: 1, block: 'deck' };
  if (fig.drop === true && !dropped && t > DROP.lift[0]) {
    const lift = phaseOf(t, DROP.lift[0], DROP.lift[1]);
    const start = boatAt(n, 1, n.onBoard).deck;
    const up = { x: n.boatX + 1.2 + (n.floorX - n.boatX - 1.2) * lift, y: start + 6 * lift };
    const k = Math.max(0, Math.min(1, (t - DROP.fall[0]) / DROP.fall[1]));
    state = { carried: 1 - lift, block: { x: up.x, y: up.y * (1 - k * k * (3 - 2 * k)) } };
  }
  const level = levelOf(n, state.carried, state.block === 'deck' ? Infinity : state.block.y);
  const status = state.block === 'deck' ? 'On board' : state.carried > 0 ? 'Lifting' : state.block.y >= level ? 'In the air' : 'Sinking';
  const levels = fig.levels || dropped;
  const { title, rows } = readings(fig, n, levels, level, status);
  const values = rows.map(([key, val]) => `${key}: ${val.startsWith('?') ? 'hidden' : val}`).join('. ');
  const setup = levels ? (n.neutral ? 'Block suspended under water.' : 'Block resting on the bottom.')
    : state.block === 'deck' ? 'Floating boat and block.' : 'The boat floats. Block:';
  const label = `${setup} ${title}. ${values}.`;
  return (
    <Group {...diagramLabel(Platform.OS, label)}>
      <TankScene n={n} k={7} x0={41} state={state} clock={clock} levels={levels} ruler />
      {stage(clock, PEN.labels, <Panel title={title} rows={rows} />)}
    </Group>
  );
}

/** One tank at `k` viewBox units per cm, its inside left wall at `x0`. */
function TankScene({ n, k, x0, state, clock, levels, ruler, title, note }: { n: Num; k: number; x0: number; state: State; clock: DrawClock; levels?: boolean; ruler?: boolean; title?: string; note?: string }) {
  const { palette: p, soft, material: m } = useTheme();
  const X = (cm: number) => x0 + cm * k;
  const Y = (cm: number) => FLOOR - cm * k;
  const w = n.width * k;
  const top = Y(TANK_H);
  const deck = state.block === 'deck';
  const L = levelOf(n, state.carried, deck ? Infinity : (state.block as { y: number }).y);
  const boat = boatAt(n, state.carried, L);
  const hullBottom = L - boat.draft;
  const bx = deck ? n.boatX + 1.2 : (state.block as { x: number }).x;
  const by = deck ? boat.deck : (state.block as { y: number }).y;
  const hull = hullPath(X(n.boatX), Y(hullBottom), HULL.len * k, HULL.h * k);
  const oldLevel = n.onBoard;
  const sameLevel = levels && Math.abs(oldLevel - L) < 1e-8;
  return (
    <Group>
      {stage(clock, PEN.ground, <Hatch x1={x0 - 12} x2={x0 + w + 12} y={FLOOR + 4} color={p.draw} clock={clock} from={PEN.ground[0]} to={PEN.ground[1]} />)}
      {stage(clock, PEN.water, <Rect x={x0} y={Y(L)} width={w} height={FLOOR - Y(L)} fill={m.water} />)}
      {stage(clock, PEN.boat, <Block x={X(bx)} yb={Y(by)} w={n.bw * k} h={n.bh * k} />)}
      {stage(clock,
        PEN.boat,
        <Group>
          <Path d={hull} fill={soft.A.fill} stroke={soft.A.edge} strokeWidth={2} strokeLinejoin="round" />
        </Group>,
      )}
      {/* the water's surface over the boat and the block, then the glass */}
      {!sameLevel && stage(clock,
        PEN.water,
        <Group>
          <Line x1={x0} y1={Y(L)} x2={x0 + w} y2={Y(L)} stroke={p.draw} strokeWidth={stroke.thin} />
        </Group>,
      )}
      {stage(clock,
        PEN.tank,
        <Group>
          <Path d={`M${x0 - 2},${top} V${FLOOR + 2} H${x0 + w + 2} V${top}`} stroke={p.draw} strokeWidth={stroke.force} fill="none" strokeLinejoin="round" />
          {ruler && <TankRuler x={x0 - 6} k={k} />}
        </Group>,
      )}
      {levels &&
        stage(clock,
          PEN.labels,
          <Group>
            <Line x1={x0 - 2} y1={Y(oldLevel)} x2={x0 + w + 2} y2={Y(oldLevel)} stroke={p.ink} strokeWidth={stroke.thin} strokeDasharray="5 3" />
            <Dim a={[x0 + w + 9, Y(oldLevel)]} b={[x0 + w + 9, Y(L)]} />
          </Group>,
        )}
      {title &&
        stage(clock,
          PEN.labels,
          <Group>
            <MonoLabel x={x0 + w / 2} y={top - 53} text={title} color={p.label} size={16} />
            <MonoLabel x={x0 + w / 2} y={top - 29} text={note ?? ''} color={p.ink} size={17} />
            <MonoLabel x={x0 + w / 2} y={FLOOR + 18} text={`Level ${fixed(L, 2)} cm`} color={p.ink} size={16} />
          </Group>,
        )}
    </Group>
  );
}

/** A pontoon boat seen from the side: flat deck, a raked bow on the right, a square stern. `x`: its middle, `yb`: its bottom. */
function hullPath(x: number, yb: number, len: number, h: number): string {
  const l = x - len / 2;
  const r = x + len / 2;
  return `M${l},${yb - h} H${r + 4} L${r - 8},${yb} H${l + 2} L${l},${yb - 3} Z`;
}

/** The steel block. `x`: its middle, `yb`: its bottom. */
function Block({ x, yb, w, h }: { x: number; yb: number; w: number; h: number }) {
  const { soft } = useTheme();
  return <Rect x={x - w / 2} y={yb - h} width={w} height={h} rx={3} fill={soft.B.fill} stroke={soft.B.edge} strokeWidth={2} />;
}

/** A cm scale on the outside of the tank's left wall, 0 to 20. */
function TankRuler({ x, k }: { x: number; k: number }) {
  const { palette: p } = useTheme();
  const ticks: RulerTick[] = [];
  for (let c = 0; c <= TANK_H; c++) ticks.push({ at: FLOOR - c * k, len: c % 5 === 0 ? 6 : 3, label: c % 10 === 0 ? String(c) : undefined });
  return (
    <Ruler axis="y" at={x} from={FLOOR} to={FLOOR - TANK_H * k} line={false} ticks={ticks} side={-1} labelAt={-8} labelDy={3} labelSize={16} labelAnchor="end" tickColor={p.label} tickWidth={0.9}>
      <MonoLabel x={x - 8} y={FLOOR - TANK_H * k - 21} text="cm" color={p.label} size={16} anchor="end" />
    </Ruler>
  );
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

function Panel({ title, rows }: ReturnType<typeof readings>) {
  const { palette: p } = useTheme();
  const x = 237;
  const four = rows.length === 4;
  return (
    <Group>
      <MonoLabel x={x} y={four ? 19 : 29} text={title} color={p.ink} size={17} anchor="start" />
      {rows.map(([name, value, sample], i) => {
        const y = four ? 46 + i * 49 : 64 + i * 58;
        return (
          <Group key={name}>
            <MonoLabel x={x} y={y} text={name} color={p.label} size={16} anchor="start" />
            {sample && <Line x1={306} y1={y - 5} x2={333} y2={y - 5} stroke={p.ink} strokeWidth={stroke.thin} strokeDasharray={sample === 'dashed' ? '5 3' : undefined} />}
            <MonoLabel x={x} y={y + 22} text={value} color={p.ink} size={16} anchor="start" />
          </Group>
        );
      })}
    </Group>
  );
}
