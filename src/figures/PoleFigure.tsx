// FIG: a pole fixed to a wall, rising at an angle, with a sign hanging from its end. The sign's weight acts straight
// down, so its line of action is vertical and the perpendicular distance from the fixing is the horizontal one,
// L cos θ (src/physics/moments). With `candidates` three dashed distances can be tapped.
import { Circle, G as Group, Path, Rect } from 'react-native-svg';
import { momentAtAngle } from '@/physics/moments';
import { fixed } from '@/physics/format';
import { POLE_IDS, type PoleFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { STILL, type DrawClock } from './anim';
import { ForceArrow } from './draw';
import { Bearing, Label, Plank, face } from './momentum/LabKit';
import { MomentumDrawing } from './MomentumDrawing';
import type { TapProps, TapTarget } from './Sheet';
import { AngleArc, RightAngle, TurnArc } from './turning';
import { Dim, stage } from './kit';

export const POLE_VB = { w: 340, h: 230 };

const PEN = { wall: [0, 0.3], pole: [0.25, 0.55], forces: [0.55, 0.75], marks: [0.72, 0.95] } as const;
const RAD = Math.PI / 180;
const WALL = 44; // the wall's face
const FIX: [number, number] = [WALL, 190]; // where the pole is fixed
const K = 125; // viewBox units per metre
const KW = 1; // viewBox units per newton
const HEIGHT_X = 306; // where the dashed height is drawn
const BOX = 52;

/** The pole's far end, the sign's centre and the moment of its weight about the fixing (clockwise). */
function geometry(fig: PoleFig) {
  const end: [number, number] = [FIX[0] + fig.L * Math.cos(fig.angle * RAD) * K, FIX[1] - fig.L * Math.sin(fig.angle * RAD) * K];
  const sign: [number, number] = [end[0], end[1] + 30];
  return { end, sign, across: fig.L * Math.cos(fig.angle * RAD), M: momentAtAngle(fig.W, fig.L, 90 - fig.angle) };
}

export function poleParams(fig: PoleFig): string {
  return `L = ${fixed(fig.L, 1)} m, W = ${fixed(fig.W, 0)} N`;
}

export function poleTargets(fig: PoleFig): TapTarget[] {
  if (!fig.candidates) return [];
  const { end } = geometry(fig);
  const n: [number, number] = [-Math.sin(fig.angle * RAD), -Math.cos(fig.angle * RAD)]; // across the pole, upwards
  const centres: Record<(typeof POLE_IDS)[number], [number, number]> = {
    along: [(FIX[0] + end[0]) / 2 + n[0] * 18, (FIX[1] + end[1]) / 2 + n[1] * 18],
    height: [HEIGHT_X, (FIX[1] + end[1]) / 2],
    across: [(FIX[0] + end[0]) / 2, FIX[1]],
  };
  const names = { along: 'the length of the pole', height: 'the height of its end above the fixing', across: 'the horizontal distance' };
  return POLE_IDS.map((id) => ({ id, x: centres[id][0] - BOX / 2, y: centres[id][1] - BOX / 2, w: BOX, h: BOX, label: names[id] }));
}

export function PoleFigure({ fig, tap, clock = STILL }: { fig: PoleFig; tap?: TapProps; clock?: DrawClock }) {
  const { palette: p, dark } = useTheme();
  const signTone = face('B');
  const { end, sign, across, M } = geometry(fig);
  const shown = fig.moment === 'shown';
  const wTip: [number, number] = [sign[0], sign[1] + 14 + fig.W * KW];
  const lineX = end[0];

  return (
    <MomentumDrawing description={`A ${fig.L} m pole slopes up ${fig.angle} degrees from a wall. A ${fig.W} N sign hangs from its far end.${shown ? ` Moment ${fixed(M, 1)} N m clockwise.` : ''}`}>
      {stage(clock,
        PEN.wall,
        <Group>
          <Rect x={7} y={14} width={31} height={207} rx={2} fill={dark ? '#34435D' : '#DDE6F2'} />
          <Path d="M37 14V221" stroke="#7C8BA0" strokeWidth={3} />
          {[40, 66, 92, 118, 144, 170, 196].map((y, i) =>
            <Path key={y} d={`M8 ${y}H36M${i % 2 ? 17 : 28} ${y}v-26`} opacity={.85} stroke={p.paper} strokeWidth={2} />)}
          <Rect x={WALL - 9} y={FIX[1] - 25} width={12} height={50} rx={3} fill="#596C87" />
          <Path d={`M${WALL - 7} ${FIX[1] - 22}v44`} stroke="#BFCCE0" strokeWidth={2} />
          {[-18, 18].map(offset => <Circle key={offset} cx={WALL - 3} cy={FIX[1] + offset} r={2.3} fill="#E9F0F6" />)}
        </Group>,
      )}

      {stage(clock,
        PEN.pole,
        <Group>
          <Group transform={`rotate(${-fig.angle} ${FIX[0]} ${FIX[1]})`}>
            <Plank x={FIX[0]} y={FIX[1]} width={fig.L * K} thickness={17} />
          </Group>
          <Path d={`M${sign[0] - 22} ${sign[1] - 13}L${end[0]} ${end[1]}L${sign[0] + 22} ${sign[1] - 13}`}
            stroke={p.draw} strokeWidth={2} fill="none" />
          <Bearing x={end[0]} y={end[1]} r={5} />
          <Group transform={`translate(${sign[0]} ${sign[1]})`}>
            <Rect x={-34} y={-13} width={68} height={34} rx={5} fill={signTone.side} />
            <Rect x={-34} y={-16} width={68} height={33} rx={5} fill={signTone.fill} />
            <Path d="M-29 -14H29" stroke={signTone.top} strokeWidth={2} />
            <Label x={0} y={7} text="Café" color="#163E39" size={18} />
          </Group>
          <Bearing x={FIX[0]} y={FIX[1]} />
          {fig.candidates && <Label x={FIX[0] + 8} y={FIX[1] + 32} text="Wall pivot" color={p.ink} size={17} anchor="start" />}
          <AngleArc at={FIX} r={30} from={0} sweep={-fig.angle} color={p.label} />
          <Label x={FIX[0] + Math.cos((-fig.angle / 2) * RAD) * 62} y={FIX[1] + Math.sin((-fig.angle / 2) * RAD) * 62 + 5} text={`${fixed(fig.angle, 0)}°`} color={p.ink} size={19} />
          <Path d={`M${FIX[0]},${FIX[1]} H${FIX[0] + 48}`} stroke={p.label} strokeWidth={stroke.thin} strokeDasharray="2 3" />
        </Group>,
      )}

      {stage(clock,
        PEN.forces,
        <Group>
          {/* the line of action of the weight, straight down through the end */}
          {(shown || fig.candidates) && <Path d={`M${lineX},${end[1] - 10} V${end[1] + 13} M${lineX} ${sign[1] + 21} V${FIX[1] + 12}`} stroke={p.force} strokeWidth={stroke.thin} strokeDasharray="4 4" opacity={0.75} />}
          <ForceArrow x1={sign[0]} y1={sign[1] + 21} x2={wTip[0]} y2={wTip[1]} color={p.force} />
          <Label x={sign[0] - 10} y={wTip[1] + 6} text={`${fixed(fig.W, 0)} N`} color={p.forceText} size={22} anchor="end" />
        </Group>,
      )}

      {stage(clock,
        PEN.marks,
        <Group>
          {fig.candidates ? (
            <Group>
              <Dim a={FIX} b={end} offset={18} dashed />
              <Dim a={[HEIGHT_X, FIX[1]]} b={[HEIGHT_X, end[1]]} dashed />
              <Path d={`M${end[0] + 6},${end[1]} H${HEIGHT_X + 6}`} stroke={p.label} strokeWidth={stroke.thin} strokeDasharray="2 3" />
              <Dim a={FIX} b={[lineX, FIX[1]]} dashed />
              {tap?.marks?.across === 'right' && (
                <RightAngle at={[lineX, FIX[1]]} u={[-1, 0]} v={[0, -1]} color={p.ok} />
              )}
              {poleTargets(fig).map(({ id, x, y, w, h }) => {
                const mark = tap?.marks?.[id];
                const on = tap?.selected === id;
                const ink = mark === 'right' ? p.ok : mark === 'wrong' ? p.bad : on ? p.select : p.label;
                return <Group key={id} transform={`translate(${x + w / 2} ${y + h / 2})`}>
                  <Circle r={15} fill={p.paper} stroke={ink} strokeWidth={on || mark ? 2.6 : 1.8} />
                  {mark ? (
                    <Path d={mark === 'right' ? 'M-6 0l4 4 8 -9' : 'M-5 -5L5 5M-5 5L5 -5'} stroke={ink} strokeWidth={2.6}
                      strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  ) : <Circle r={on ? 7 : 3.5} fill={ink} />}
                </Group>;
              })}
            </Group>
          ) : (
            <Dim a={FIX} b={end} offset={18} text={`${fixed(fig.L, 1)} m`} />
          )}
          {shown && (
            <Group>
              <Dim a={FIX} b={[lineX, FIX[1]]} text={`x = ${fixed(across, 2)} m`} strong />
              <RightAngle at={[lineX, FIX[1]]} u={[-1, 0]} v={[0, -1]} color={p.ink} />
              <TurnArc cx={FIX[0]} cy={FIX[1]} r={17} from={-80} sweep={150} color={p.ink} />
            </Group>
          )}
          {fig.moment !== undefined && <Label x={WALL + 16} y={22} text={shown ? `M = ${fixed(M, 1)} N m` : 'M = ?'} color={p.ink} size={22} anchor="start" />}
        </Group>,
      )}
    </MomentumDrawing>
  );
}
