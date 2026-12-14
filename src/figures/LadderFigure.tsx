import { Circle, G, Path, Rect } from 'react-native-svg';
import { ladderWallPush, weight } from '@/physics/dynamics';
import { fixed } from '@/physics/format';
import { LADDER_IDS, type LadderFig } from '@/content/types';
import { STILL, type DrawClock } from './anim';
import { CgMark, DrawnFade, ForceArrow } from './draw';
import type { TapProps, TapTarget } from './Sheet';
import { TapBoxes } from './kit';
import { Note, useRig } from './forces/Studio';

export const LADDER_VB = { w: 340, h: 230 };
const WALL = 244, FLOOR = 209;
const LENGTH = 158, HALF = 10, K = 0.53, BOX = 60;

export function ladderForces(fig: LadderFig) {
  const w = weight(fig.m);
  const s = ladderWallPush(w, fig.angle);
  return { W: w, S: s, N: w, F: s };
}

export function ladderParams(fig: LadderFig): string {
  return `${fig.m} kg · ${fig.angle}° to the floor`;
}

function geometry(fig: LadderFig) {
  const a = fig.angle * Math.PI / 180;
  const c = Math.cos(a), s = Math.sin(a);
  // End shoes are cut flush with the wall and floor. Locations, not
  // decorative arrow lengths, carry the information in the prediction.
  const x = WALL - HALF * s - LENGTH * c;
  const y = FLOOR - LENGTH * s;
  const tips = {
    normal: [WALL - 148, y],
    perp: [WALL - 82 * s, y - 82 * c],
    up: [WALL, y - 37],
  };
  return { c, s, x, y, mx: x + LENGTH * c / 2, my: (FLOOR + y) / 2, tips };
}

export function ladderTargets(fig: LadderFig): TapTarget[] {
  if (!fig.candidates) return [];
  const { tips } = geometry(fig);
  const names = { normal: 'at right angles to the wall, away from it', perp: 'at right angles to the ladder', up: 'straight up the wall' };
  return LADDER_IDS.map(id => ({
    id, x: tips[id][0] - BOX / 2, y: Math.max(1, tips[id][1] - BOX / 2), w: BOX, h: BOX, label: names[id],
  }));
}

export function LadderFigure({ fig, tap, clock = STILL }: { fig: LadderFig; tap?: TapProps; clock?: DrawClock }) {
  const { p, m, enamel, shade, rim, gold, brass, black } = useRig();
  const { x, y, mx, my, tips, c, s } = geometry(fig);
  const f = ladderForces(fig);
  const label = (k: keyof typeof f) => fig.values ? `${k}  ${fixed(f[k], k === 'W' || k === 'N' ? 2 : 1)} N` : k;
  const has = (k: keyof typeof f) => fig.forces.includes(k);
  return (
    <G>
      <Rect x={WALL} y={5} width={46} height={207} rx={4} fill={m.water} />
      <Path d="M253 83 l27 -27 M253 100 l27 -27 M253 180 l27 -27" fill="none" stroke={p.paper} strokeWidth={4} />
      <Path d={`M${WALL} 5 V${FLOOR}`} stroke={p.label} strokeWidth={2.2} />
      <Rect x={19} y={FLOOR} width={291} height={14} rx={2} fill={m.floor} />
      <Path d="M20 209 H309" stroke={p.draw} strokeWidth={2} />
      <Path d={Array.from({ length: 28 }, (_, i) => `M${24 + 10 * i} 221 l7 -9`).join('')} stroke={m.metalSide} strokeWidth={2} />
      <G transform={`translate(${x} ${FLOOR}) rotate(${-fig.angle})`}>
        {[23, 45, 67, 89, 111, 133].map(u => (
          <G key={u}>
            <Rect x={u - 3} y={-11} width={7} height={22} fill={brass} />
            <Rect x={u - 3} y={-11} width={4.5} height={22} fill={gold} />
          </G>
        ))}
        {[-HALF, HALF].map(h => (
          <G key={h}>
            <Path d={`M${5 + h * c} ${h} H${LENGTH - 4}`} stroke={shade} strokeWidth={8} strokeLinecap="round" />
            <Path d={`M${5 + h * c} ${h - 1} H${LENGTH - 4}`} stroke={enamel} strokeWidth={5} />
            <Path d={`M${5 + h * c} ${h - 3} H${LENGTH - 4}`} stroke={rim} strokeWidth={1.6} />
            <Rect x={h * c + 1} y={h - 4} width={8} height={8} rx={2} fill={black} />
          </G>
        ))}
      </G>
      <Path d={`M${x - 13} 206 h26 M241 ${y - 5} v12`} stroke={p.draw} strokeWidth={6} strokeLinecap="round" />
      <Path d={`M${x + 59} ${FLOOR} A59 59 0 0 0 ${x + 59 * c} ${FLOOR - 59 * s}`} stroke={p.muted} fill="none" strokeWidth={1.6} />
      <Note x={x + 66} y={FLOOR - 35}>{`${fig.angle}°`}</Note>
      {fig.candidates && (
        <G>
          <TapBoxes targets={ladderTargets(fig)} tap={tap} />
          {LADDER_IDS.map(id => <ForceArrow key={id} x1={WALL} y1={y} x2={tips[id][0]} y2={tips[id][1]} color={p.force} dashed />)}
          <Circle cx={WALL} cy={y} r={4} fill={p.force} />
        </G>
      )}
      <DrawnFade clock={clock} from={0.05} to={0.48}>
        {has('S') && (
          <G>
            <ForceArrow x1={WALL} y1={y} x2={WALL - f.S * K} y2={y} color={p.force} />
            <Note x={WALL - f.S * K - 9} y={y + 3} anchor="end" ink={p.forceText}>{label('S')}</Note>
          </G>
        )}
        {has('W') && (
          <G>
            <ForceArrow x1={mx} y1={my} x2={mx} y2={my + f.W * K} color={p.force} />
            {fig.values
              ? <G>
                  <Path d={`M114 ${my} H${mx - 9}`} stroke={p.label} strokeWidth={1.4} strokeDasharray="4 4" />
                  <Note x={109} y={my + 5} anchor="end" ink={p.forceText}>{label('W')}</Note>
                </G>
              : <Note x={mx + 17} y={my + 16} ink={p.forceText}>W</Note>}
          </G>
        )}
        {has('N') && (
          <G>
            <ForceArrow x1={x} y1={FLOOR} x2={x} y2={FLOOR - f.N * K} color={p.force} />
            <Note x={x - 11} y={FLOOR - f.N * K + 6} anchor="end" ink={p.forceText}>{label('N')}</Note>
          </G>
        )}
        {has('F') && (
          <G>
            {!fig.askF && <ForceArrow x1={x} y1={FLOOR} x2={x + f.F * K} y2={FLOOR} color={p.force} />}
            <Note x={x - 18} y={FLOOR - 13} anchor="end" ink={p.forceText}>{fig.askF ? 'F ?' : label('F')}</Note>
          </G>
        )}
        <CgMark x={mx} y={my} color={p.draw} />
      </DrawnFade>
    </G>
  );
}
