// The nut is stuck. Show how to construct the moment arm, not an invented
// rotation speed. The force, pivot and every dimension stay fixed as it traces.
import { Circle, G as Group, Line, Path } from 'react-native-svg';
import { fixed } from '@/physics/format';
import type { SpannerFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { STILL, useLoopTime, type DrawClock } from './anim';
import { ForceArrow, ForceLetter, MonoLabel, polyPath, rectPath } from './draw';
import { AngleArc, RightAngle, TurnArc } from './turning';
import { Dim, stage, Tag } from './kit';
import { MomentumDrawing } from './MomentumDrawing';
import { construction, pullLabels } from './spanner-construction';

export const SPANNER_VB = { w: 340, h: 230 };

const PEN = { tool: [0, 0.4], pulls: [0.38, 0.62], marks: [0.6, 0.95] } as const;
const RAD = Math.PI / 180;

export function spannerParams(fig: SpannerFig): string {
  return `F = ${fixed(fig.F, 0)} N${fig.pulls.length > 1 ? ' each' : ''}`;
}

export const spannerPlays = (fig: SpannerFig, live?: number) =>
  fig.play === true && live === undefined && fig.perp === 'shown' && fig.pulls.some((p) => p.angle > 0);

type FigProps = { fig: SpannerFig; live?: number; playing?: boolean; clock?: DrawClock };

export function SpannerFigure({ fig, live, playing = false, clock = STILL }: FigProps) {
  const { palette: p, soft } = useTheme();
  const pulls = fig.pulls.map((pull, i) => (i === 0 && live !== undefined ? { ...pull, angle: live } : pull));
  const labels = pulls.map((pull) => pullLabels(fig, pull, live !== undefined));
  const pair = pulls.length > 1;
  const plays = spannerPlays(fig, live);
  const t = useLoopTime(plays && playing && !clock.on, 1.2, plays, 2.4);
  const fraction = Math.min(1, t / 1.2);
  const progress = fraction * fraction * (3 - 2 * fraction);
  const head = pair ? 15 : 21;
  const arrow = pair ? 62 : 76;
  const k = pair ? 400 : 780;
  return (
    <MomentumDrawing description={labels.map((l) => l.description).join(' ')}>
      {pair && <Line x1={170} y1={10} x2={170} y2={221} stroke={p.paperLine} strokeWidth={stroke.thin} strokeDasharray="3 4" />}
      {pulls.map((pull, i) => {
        const { name, x, r, moment } = labels[i];
        const nx = pair ? i * 170 + 40 : 58;
        const ny = pair ? 154 : 164;
        const { dir, hand, foot, right, toNut, along, onLine } = construction([nx, ny], k, pull);
        const tip = onLine(arrow);
        const start = onLine(-14);
        const end = onLine(Math.max(arrow, Math.hypot(hand[0] - foot[0], hand[1] - foot[1])) + 14);
        const tone = soft[i === 0 ? 'A' : 'B'];
        const hw = head * 0.72;
        const hex = polyPath([0, 1, 2, 3, 4, 5].map((j) => [nx + Math.cos((j * 60 + 30) * RAD) * head * 0.6, ny + Math.sin((j * 60 + 30) * RAD) * head * 0.6] as const));
        const handle = rectPath(nx + head * 0.5, ny - hw / 2, fig.length * k - head * 0.5, hw, hw / 2);
        const dimY = pair ? 184 : 197;
        const left = 12 + i * 170;
        const markX = pull.angle <= 10 ? nx - 32 : (nx + foot[0]) / 2 + dir[0] * 19;
        const markY = pull.angle <= 10 ? ny - 14 : (ny + foot[1]) / 2 + dir[1] * 19;
        return (
          <Group key={pull.who}>
            {stage(clock, PEN.tool,
              <Group>
                <Path d={handle.d} fill={tone.fill} stroke={tone.edge} strokeWidth={2} />
                <Circle cx={nx} cy={ny} r={head} fill={tone.fill} stroke={tone.edge} strokeWidth={2} />
                <Path d={hex.d} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.body} />
                <Circle cx={nx} cy={ny} r={2.6} fill={p.draw} />
                <MonoLabel x={left} y={22} text={`${name} · ${pull.angle}°`} color={p.ink} size={16} anchor="start" />
              </Group>,
            )}
            {stage(clock, PEN.pulls,
              <Group>
                {x && <Line x1={start[0]} y1={start[1]} x2={end[0]} y2={end[1]} stroke={p.forceText} strokeWidth={stroke.body} strokeDasharray="5 4" />}
                <ForceArrow x1={hand[0]} y1={hand[1]} x2={tip[0]} y2={tip[1]} color={p.force} />
                <Circle cx={hand[0]} cy={hand[1]} r={3.5} fill={p.force} />
                <ForceLetter x={tip[0] - dir[1] * 15} y={tip[1] + dir[0] * 16 + 4} text="F" color={p.forceText} size={16} />
              </Group>,
            )}
            {stage(clock, PEN.marks,
              <Group>
                <Dim a={[nx, dimY]} b={[hand[0], dimY]} />
                <MonoLabel x={(nx + hand[0]) / 2} y={dimY + 21} text={r} color={p.label} size={14} />
                {pull.angle > 0 && !right && (!x || pull.angle < 75) && (
                  <AngleArc at={hand} r={pair ? 24 : 38} from={180} sweep={pull.angle} color={p.label} />
                )}
                {right && !x && <RightAngle at={hand} u={[0, -1]} v={[-1, 0]} size={13} color={p.ink} />}
                {x && pull.angle > 0 && (
                  <Group>
                    <Line x1={nx} y1={ny} x2={foot[0]} y2={foot[1]} stroke={p.ink} strokeWidth={stroke.body} />
                    <RightAngle at={foot} u={toNut} v={along} color={p.ink} size={right ? 13 : 8} />
                    <Circle cx={foot[0]} cy={foot[1]} r={2.5} fill={p.ink} />
                    <Tag x={markX} y={markY + 4} text="x" size={15} />
                    {plays && progress > 0 && progress < 1 && (
                      <Circle cx={nx + progress * (foot[0] - nx)} cy={ny + progress * (foot[1] - ny)}
                        r={4.5} fill={p.ink} stroke={p.paper} strokeWidth={1.5} />
                    )}
                  </Group>
                )}
                {x && x !== 'x' && <MonoLabel x={pair ? left : 328} y={pair ? 43 : 22} text={x} anchor={pair ? 'start' : 'end'} color={p.ink} size={16} />}
                {moment && <MonoLabel x={left} y={pair && x ? 64 : 43} text={moment} color={p.ink} size={14} anchor="start" />}
                {fig.moment === 'shown' && pull.angle > 0 && (
                  <TurnArc cx={nx} cy={ny} r={head + 11} from={-100} sweep={-142} color={p.ink} />
                )}
              </Group>,
            )}
          </Group>
        );
      })}
    </MomentumDrawing>
  );
}
