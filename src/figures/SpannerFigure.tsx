// The nut is stuck. Show how to construct the moment arm, not an invented
// rotation speed. The force, pivot and every dimension stay fixed as it traces.
import { Circle, G as Group, Line, Path } from 'react-native-svg';
import { fixed } from '@/physics/format';
import type { SpannerFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { STILL, type DrawClock } from './anim';
import { ForceArrow, ForceLetter, polyPath } from './draw';
import { AngleArc, RightAngle, TurnArc } from './turning';
import { Dim, stage, Tag } from './kit';
import { MomentumDrawing, useMomentumTime } from './MomentumDrawing';
import { face, Label } from './momentum/LabKit';
import { construction, pullLabels } from './spanner-construction';

export const SPANNER_VB = { w: 340, h: 230 };

const PEN = { tool: [0, 0.4], pulls: [0.38, 0.62], marks: [0.6, 0.95] } as const;
const RAD = Math.PI / 180;

export function spannerParams(fig: SpannerFig): string {
  return `F = ${fixed(fig.F, 0)} N${fig.pulls.length > 1 ? ' each' : ''}`;
}

export const spannerPlays = (fig: SpannerFig, live?: number) =>
  fig.play === true && live === undefined && fig.perp === 'shown' && fig.pulls.some((p) => p.angle > 0);

type FigProps = { fig: SpannerFig; live?: number; playing?: boolean; clock?: DrawClock; still?: boolean; setEnded?: (ended: boolean) => void };
const ignoreEnd = () => {};

export function SpannerFigure({ fig, live, playing = false, clock = STILL, still = false, setEnded = ignoreEnd }: FigProps) {
  const { palette: p } = useTheme();
  const pulls = fig.pulls.map((pull, i) => (i === 0 && live !== undefined ? { ...pull, angle: live } : pull));
  const labels = pulls.map((pull) => pullLabels(fig, pull, live !== undefined));
  const pair = pulls.length > 1;
  const plays = spannerPlays(fig, live);
  const t = useMomentumTime(plays && playing && !still && !clock.on, 1.3, plays ? 'construct' : 'set-angle', setEnded);
  const fraction = !plays || still ? 1 : Math.min(1, t / 1.3);
  const progress = fraction * fraction * (3 - 2 * fraction);
  const head = pair ? 23 : 29;
  const arrow = pair ? 62 : 76;
  const k = pair ? 400 : 780;
  return (
    <MomentumDrawing description={labels.map((l) => l.description).join(' ')}>
      {pair && <Line x1={170} y1={10} x2={170} y2={221} stroke={p.paperLine} strokeWidth={stroke.thin} strokeDasharray="3 4" />}
      {pulls.map((pull, i) => {
        const { name, x, r, moment } = labels[i];
        const nx = pair ? i * 170 + 40 : 58;
        const ny = pair ? 162 : 164;
        const { dir, hand, foot, right, toNut, along, onLine } = construction([nx, ny], k, pull);
        const tip = onLine(arrow);
        const start = onLine(-14);
        const end = onLine(Math.max(arrow, Math.hypot(hand[0] - foot[0], hand[1] - foot[1])) + 14);
        const tone = face(i === 0 ? 'A' : 'B');
        const hw = head * 0.43;
        const hex = polyPath([0, 1, 2, 3, 4, 5].map((j) => [nx + Math.cos((j * 60 + 30) * RAD) * head * 0.6, ny + Math.sin((j * 60 + 30) * RAD) * head * 0.6] as const));
        const length = fig.length * k;
        const handle = `M0 -${hw} Q${head * 1.3} -${hw * .53} ${length - hw} -${hw} a${hw} ${hw} 0 0 1 0 ${2 * hw} Q${head * 1.3} ${hw * .56} 0 ${hw}Z`;
        const dimY = pair ? 192 : 197;
        const left = 12 + i * 170;
        const markX = pull.angle <= 10 ? nx - 32 : (nx + foot[0]) / 2 + dir[0] * 19;
        const markY = pull.angle <= 10 ? ny - 14 : (ny + foot[1]) / 2 + dir[1] * 19;
        return (
          <Group key={pull.who}>
            {stage(clock, PEN.tool,
              <Group>
                <Group transform={`translate(${nx} ${ny})`}>
                  <Path d={handle} fill={tone.side} transform="translate(0 5)" />
                  <Path d={handle} fill={tone.fill} />
                  <Path d={`M${head} -${hw * .57}L${length - hw} -${hw * .78}`} stroke={tone.top} strokeWidth={2} strokeLinecap="round" />
                  <Path d={`M${head + 6} 1H${length - 2 * hw}`} stroke={tone.lip} strokeWidth={hw * .71} strokeLinecap="round" />
                  <Circle cy={4} r={head} fill={tone.side} />
                  <Circle r={head} fill={tone.fill} />
                  <Path d={`M-${head - 2} 0A${head - 2} ${head - 2} 0 0 1 3 -${head - 2}`} stroke={tone.top} strokeWidth={3} fill="none" />
                  <Circle r={head * .72} fill={tone.edge} />
                </Group>
                <Path d={hex.d} transform="translate(0 2)" fill="#36485F" />
                <Path d={hex.d} fill="#C5D2E5" stroke="#74869C" strokeWidth={1.5} />
                <Path d={`M${nx - head * .48} ${ny - head * .25}l${head * .48} -${head * .3}l${head * .48} ${head * .3}`} stroke="white" fill="none" strokeWidth={1.7} />
                <Circle cx={nx} cy={ny} r={head * .24} fill="#5A697C" />
                <Circle cx={nx} cy={ny} r={head * .16} fill="#E5EBF5" />
                {live !== undefined && <Label x={nx} y={ny + 57} text="Pivot" color={p.ink} size={19} />}
                {x && !right && pull.angle > 0 && <Path d={`M${nx} ${ny}L${hand[0]} ${ny}L${foot[0]} ${foot[1]}Z`}
                  fill={tone.edge} opacity={progress * .16} />}
                {live === undefined && <Label x={left} y={22} text={`${name} · ${pull.angle}°`} color={p.ink} size={20} anchor="start" />}
              </Group>,
            )}
            {stage(clock, PEN.pulls,
              <Group>
                {x && <Line x1={start[0]} y1={start[1]} x2={end[0]} y2={end[1]} stroke={p.forceText} strokeWidth={stroke.body} strokeDasharray="5 4" />}
                <ForceArrow x1={hand[0]} y1={hand[1]} x2={tip[0]} y2={tip[1]} color={p.force} width={4.5} />
                <Circle cx={hand[0]} cy={hand[1]} r={3.5} fill={p.force} />
                {live === 0 && <Circle cx={nx} cy={ny} r={11} fill="none" stroke={p.forceText} strokeWidth={2.2} />}
                <ForceLetter x={tip[0] - dir[1] * 15} y={tip[1] + dir[0] * 16 + 4} text="F" color={p.forceText} size={16} />
              </Group>,
            )}
            {stage(clock, PEN.marks,
              <Group>
                {live === undefined && <>
                  <Dim a={[nx, dimY]} b={[hand[0], dimY]} />
                  <Label x={(nx + hand[0]) / 2} y={dimY + 21} text={r.replace('r = ', '')} color={p.ink} size={19} />
                </>}
                {pull.angle > 0 && !right && (!x || pull.angle < 75) && (
                  <AngleArc at={hand} r={pair ? 24 : 38} from={180} sweep={pull.angle} color={p.label} />
                )}
                {right && !x && <RightAngle at={hand} u={[0, -1]} v={[-1, 0]} size={13} color={p.ink} />}
                {x && pull.angle > 0 && (
                  <Group>
                    <Line x1={nx} y1={ny} x2={nx + progress * (foot[0] - nx)} y2={ny + progress * (foot[1] - ny)} stroke={p.ink} strokeWidth={3} />
                    <Group opacity={Math.max(0, progress * 5 - 4)}><RightAngle at={foot} u={toNut} v={along} color={p.ink} size={right ? 13 : 8} />
                    <Circle cx={foot[0]} cy={foot[1]} r={2.5} fill={p.ink} />
                    <Tag x={markX} y={markY + 4} text="x" size={18} /></Group>
                    {plays && progress > 0 && progress < 1 && (
                      <Circle cx={nx + progress * (foot[0] - nx)} cy={ny + progress * (foot[1] - ny)}
                        r={4.5} fill={p.ink} stroke={p.paper} strokeWidth={1.5} />
                    )}
                  </Group>
                )}
                {x && x !== 'x' && <Label x={pair ? left : 328} y={pair ? 51 : 22} text={x} anchor={pair ? 'start' : 'end'} color={p.ink} size={live === undefined ? 21 : 24} />}
                {pair && !x && !moment && <Label x={left} y={51} text={`F = ${fixed(fig.F, 0)} N`} color={p.forceText} size={15} anchor="start" />}
                {moment && <Label x={left} y={pair && x ? 80 : 51} text={moment} color={p.ink} size={21} anchor="start" />}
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
