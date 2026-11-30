// FIG: the puzzle, solved. Two lifts side by side: at rest, and starting up with acceleration a.
// The same panda, the same mass; the N arrows and the readings come from src/physics/dynamics.
// The right display counts up from the at-rest reading once the figure appears.
import { G as Group, Line, Rect, Text as SvgText } from 'react-native-svg';
import { normalInLift, scaleKg } from '@/physics/dynamics';
import { fixed } from '@/physics/format';
import type { LiftPairFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { useTween } from './anim';
import { AccChevrons, ForceArrow, ForceLetter, MonoLabel } from './draw';
import { svgLetter } from '@/theme/svgFont';
import { Bo, BoFeeling, BoScales, Cabin, useStory } from './story/bo';
import { moodOf, type Mood } from './story/mood';

export const LIFT_PAIR_VB = { w: 340, h: 236 };

const S = 0.74; // the cars are drawn smaller than in the lesson
const CAR = { w: 142 * S, h: 212 * S };
const TOP = 14;
const FLOOR = TOP + CAR.h;
const K = 0.13; // viewBox units per newton for the N arrows

export function LiftPairFigure({ fig, playing }: { fig: LiftPairFig; playing: boolean }) {
  const rest = normalInLift(fig.m, 0);
  const up = normalInLift(fig.m, fig.a);
  // the right car starts at the at-rest value and climbs to the real one (reduced motion: straight to it)
  const nUp = useTween(up, playing ? rest : up, 1600);
  return (
    <Group>
      <MiniLift x={14} n={rest} caption="at rest" mood="calm" />
      <MiniLift x={180} n={nUp} caption={`a = +${fixed(fig.a, 1)} m s⁻²`} mood={moodOf(fig.a)} acc />
    </Group>
  );
}

function MiniLift({ x, n, caption, mood, acc }: { x: number; n: number; caption: string; mood: Mood; acc?: boolean }) {
  const { palette: p } = useTheme();
  const c = useStory();
  const cx = x + CAR.w / 2;
  const kg = `${fixed(scaleKg(n), 1)} kg`;
  const arrowX = x + CAR.w + 18;
  const base = FLOOR - 4;
  const seat = base - 27;
  return (
    <Group>
      <Line x1={cx} y1={0} x2={cx} y2={TOP} stroke={c.steelDk} strokeWidth={2.4} />
      <Cabin x={x} y={TOP} w={CAR.w} h={CAR.h} />
      <BoScales x={cx} y={base} width={82} height={24} />
      <Rect x={cx - 27} y={base - 20} width={54} height={16} rx={4} fill={c.lcd} />
      <SvgText x={cx} y={base - 8} fontSize={11.5} fontFamily={svgLetter} fill={c.lcdText} textAnchor="middle">
        {kg}
      </SvgText>
      <Bo x={cx} y={seat} k={0.74} mood={mood} />
      <BoFeeling x={cx} y={seat} k={0.74} mood={mood} />
      {/* N on Bo, drawn beside the car at the height of the scales' top */}
      <ForceArrow x1={arrowX} y1={seat} x2={arrowX} y2={seat - n * K} color={p.force} />
      <ForceLetter x={arrowX + 9} y={seat - n * K + 12} text="N" color={p.forceText} anchor="start" />
      {acc && <AccChevrons x={arrowX} y={TOP + 12} dir="up" color={p.draw} />}
      <MonoLabel x={cx} y={FLOOR + 20} text={caption} color={p.label} size={9.5} />
      <ForceLetter x={cx} y={FLOOR + 46} text={kg} color={p.ink} size={22} />
    </Group>
  );
}
