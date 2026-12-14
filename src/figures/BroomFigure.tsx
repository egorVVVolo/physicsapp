// FIG: a broom lying flat, balanced on a fingertip at its centre of gravity. Sawn there, each piece's weight acts at
// its own centre of gravity: the brush piece's close to the cut, the handle piece's far out. Their moments about the
// cut are equal, so their weights are not (piecesAtBalance, src/physics/moments).
import { Circle, G as Group, Path, Rect } from 'react-native-svg';
import { piecesAtBalance } from '@/physics/moments';
import { fixed } from '@/physics/format';
import type { BroomFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { phaseOf, STILL, useOnceTime, type DrawClock } from './anim';
import { CgMark, ForceArrow } from './draw';
import { Label, face } from './momentum/LabKit';
import { MomentumDrawing } from './MomentumDrawing';
import { Dim, stage } from './kit';

export const BROOM_VB = { w: 340, h: 230 };

const PEN = { finger: [0, 0.3], broom: [0.25, 0.6], marks: [0.6, 0.8], forces: [0.75, 0.95] } as const;
const K = 240; // viewBox units per metre
const CUT_X = 246; // the balance point
const Y = 122; // the handle's centre line
const ROD = 14; // the handle's thickness
const HANDLE_END = 0.9; // m, the handle runs this far left of the cut
const KW = 10; // viewBox units per newton
const STUB = 26;
const DIM_Y = 88;

const xAt = (m: number) => CUT_X + m * K;

export function broomParams(fig: BroomFig): string {
  return `broom, W = ${fixed(fig.total, 1)} N`;
}

/** Played: the finger goes, the pieces part at the cut and hang from newtonmeters; the readings then grow. */
const PART_S = 0.5;
const GROW_S = 1.2;
const GAP = 4; // each piece moves this far from the cut
const NM_TOP = 8; // the newtonmeter's body
const NM_H = 44;
const NM_K = 4.5; // viewBox units of pointer travel per newton

export function BroomFigure({ fig, clock = STILL }: { fig: BroomFig; clock?: DrawClock }) {
  const { palette: p } = useTheme();
  const [brushW, handleW] = piecesAtBalance(fig.total, fig.brush, fig.handle);
  const plays = fig.play === true && fig.pieces === 'shown';
  const t = useOnceTime(PART_S + GROW_S, plays);
  const part = plays ? phaseOf(t, 0, PART_S) : 0; // the finger goes, the pieces part
  const grow = plays ? phaseOf(t, PART_S, GROW_S) : 1; // the readings (and the weights) grow
  const dx = part * GAP;
  const grip = face('A');
  const brush = face('B');
  const pieces = fig.pieces;
  const known = pieces === 'shown';
  const piece = (at: number, W: number, name: string) => {
    const x = xAt(at) + (at < 0 ? -dx : dx);
    const len = known ? W * KW * grow : STUB;
    const reading = W * grow;
    return (
      <Group key={name}>
        {plays && (
          <Group opacity={part}>
            {/* the newtonmeter the piece hangs from, at its centre of gravity, so it hangs level */}
            <Circle cx={x} cy={NM_TOP - 3} r={3} fill="none" stroke={p.draw} strokeWidth={stroke.thin} />
            <Rect x={x - 10} y={NM_TOP} width={20} height={NM_H} rx={3} fill={brush.top} stroke={brush.side} strokeWidth={2} />
            <Path d={[0, 2, 4, 6, 8].map((n) => `M${x - 4},${NM_TOP + 7 + n * NM_K} h3`).join(' ')} stroke={brush.side} strokeWidth={1.5} />
            <Path d={`M${x - 1},${NM_TOP + 7 + reading * NM_K} h6`} stroke={grip.side} strokeWidth={3} />
            {/* the string, broken where it crosses the dimension line's numbers */}
            <Path d={`M${x},${NM_TOP + NM_H} V${DIM_Y - 12} M${x},${DIM_Y + 5} V${Y - ROD / 2}`} stroke={p.draw} strokeWidth={stroke.thin} />
            <Label x={x - 16} y={NM_TOP + 28} text={`${fixed(reading, 1)} N`} color={p.ink} size={22} anchor="end" />
          </Group>
        )}
        {len > 1 && <ForceArrow x1={x} y1={Y} x2={x} y2={Y + 9 + len} color={p.force} dashed={!known} />}
        <CgMark x={x} y={Y} color={p.draw} />
        {/* On the right the fingertip is immediately to the left of the
            force arrow. Keep unknowns underneath and the reading outside. */}
        {!plays && <Label x={known && at > 0 ? 312 : x} y={Y + 9 + len + 21}
          text={known ? `${fixed(W, 1)} N` : '? N'} color={p.forceText} size={19} />}
      </Group>
    );
  };

  return (
    <MomentumDrawing description={`Broom balanced on one finger. ${pieces ? `Handle centre ${fig.handle} metres left, brush centre ${fig.brush} metres right of the cut.` : 'The brush is close to the finger.'}${known ? ` Handle ${fixed(handleW, 1)} N. Brush ${fixed(brushW, 1)} N.` : ''}`}>
      {stage(clock,
        PEN.finger,
        <Group opacity={1 - part}>
          <Group transform={`translate(${CUT_X} ${Y + ROD / 2})`}>
            <Path d="M-19 101Q-24 90 -34 75L-44 61Q-46 51 -36 53L-17 66L-12 57L-11 13Q-11 0 0 0Q11 0 11 13L12 50L17 51Q24 48 30 55Q38 56 41 63Q44 77 34 100Z" fill="#AB6246" />
            <Path d="M-22 101Q-24 90 -34 75L-44 61Q-44 51 -36 56L-15 72L-9 60L-11 13Q-9 0 0 0Q9 0 8 13L8 59Q14 44 24 55Q37 58 38 68Q39 83 30 99Z" fill="#EDAE83" />
            <Path d="M-10 15C-10 3 6 3 4 16L3 22Q-2 25 -9 22Z" fill="#FFD4B7" />
            <Path d="M-6 34Q-2 36 4 34M8 57V76M19 54L18 76M29 58L28 75M-14 68Q-4 74 -3 83" fill="none" stroke="#BD7957" strokeWidth={2} strokeLinecap="round" />
            <Path d="M-25 91Q4 86 37 95V102H-25Z" fill={grip.edge} />
          </Group>
        </Group>,
      )}

      {stage(clock,
        PEN.broom,
        <Group>
          <Group transform={`translate(${CUT_X - dx} ${Y})`}>
            <Path d="M0 -7H-210Q-217 -7 -217 0T-210 7H0Z" fill={grip.edge} />
            <Path d="M0 -7H-210Q-216 -7 -216 -1T-210 4H0Z" fill={grip.fill} />
            <Path d="M-209 -4H-3" stroke={grip.top} strokeWidth={2} />
            <Rect x={-220} y={-9} width={45} height={18} rx={6} fill={grip.side} />
            <Path d="M-207 -5h28" stroke={grip.fill} opacity={.75} strokeWidth={7} strokeDasharray="2 3" />
            <Circle cx={-214} cy={0} r={3} fill={p.paper} />
          </Group>
          <Group transform={`translate(${CUT_X + dx} ${Y})`}>
            <Path d="M0 -7H24V7H0Z" fill={grip.edge} />
            <Path d="M0 -7H24V4H0Z" fill={grip.fill} />
            <Path d="M0 -4H20" stroke={grip.top} strokeWidth={2} />
            <Path d="M26 -16L70 -27L74 28L26 16Z" fill={brush.side} />
            <Path d="M26 -16L70 -27L72 21L26 12Z" fill={brush.fill} />
            <Path d={[-14, -10, -6, -2, 2, 6, 10, 14].map(d => `M29 ${d}L73 ${d * 1.7}`).join(' ')} stroke={brush.edge} strokeWidth={2.2} />
            <Path d="M25 -15L69 -26" stroke={brush.top} strokeWidth={2} />
            <Rect x={14} y={-17} width={19} height={34} rx={3} fill="#5D7189" />
            <Rect x={14} y={-17} width={19} height={28} rx={3} fill="#ACBED4" />
            <Path d="M16 -11H31" stroke="#F0F6FF" strokeWidth={4} />
            <Circle cx={23} r={3} fill="#3D526A" />
          </Group>
          {!pieces && <CgMark x={CUT_X} y={Y} color={p.draw} />}
        </Group>,
      )}

      {stage(clock,
        PEN.marks,
        <Group>
          {fig.cut && (
            <Group>
              <Path d={`M${CUT_X},${Y - 40} V${Y + 14}`} stroke={p.ink} strokeWidth={2.2} strokeDasharray="5 4" />
              {!pieces && <Label x={CUT_X - 6} y={Y - 18} text="Cut here" color={p.ink} size={19} anchor="end" />}
            </Group>
          )}
          {pieces && (
            <Group>
              {!plays && <Label x={xAt(-HANDLE_END / 2)} y={DIM_Y - 22} text="Handle piece" color={p.label} size={15} />}
              {!plays && <Label x={xAt(0.12)} y={DIM_Y - 22} text="Brush piece" color={p.label} size={15} />}
              <Dim a={[xAt(-fig.handle), DIM_Y]} b={[CUT_X, DIM_Y]} text={`${fixed(fig.handle, 2)} m`} />
              <Dim a={[CUT_X, DIM_Y]} b={[xAt(fig.brush), DIM_Y]} text={`${fixed(fig.brush, 2)} m`} />
              {!plays && <Path d={`M${xAt(-fig.handle)},${DIM_Y + 4} V${Y - 8} M${xAt(fig.brush)},${DIM_Y + 4} V${Y - 14}`} stroke={p.label} strokeWidth={stroke.thin} strokeDasharray="2 3" />}
            </Group>
          )}
        </Group>,
      )}

      {pieces &&
        stage(clock,
          PEN.forces,
          <Group>
            {piece(-fig.handle, handleW, 'handle')}
            {piece(fig.brush, brushW, 'brush')}
          </Group>,
        )}
    </MomentumDrawing>
  );
}
