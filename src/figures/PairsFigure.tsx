import { Circle, G, Path, Rect } from 'react-native-svg';
import type { PairsFig } from '@/content/types';
import { useOnceTime, type DrawClock } from './anim';
import { ForceArrow } from './draw';
import { Bo } from './story/bo';
import type { TapProps, TapTarget } from './Sheet';
import { TapBoxes } from './kit';
import { Note, useRig } from './forces/Studio';

// Two simultaneous views of the same panda. Each column isolates one
// interaction, placing the equal and opposite arrows on separate receivers.
export const PAIRS_VB = { w: 340, h: 304 };
export const PAIRS_MAX_H = 344;
const LEFT = 81, RIGHT = 251, L = 41;
const seams = { W: 105, N: 153, P: 213, E: 253 };

export function pairsTargets(): TapTarget[] {
  return [
    { id: 'W', x: RIGHT - 12, y: seams.W - 6, w: 74, h: 56, label: 'W, the force on Bo from the Earth' },
    { id: 'P', x: LEFT - 12, y: seams.P - 6, w: 74, h: 56, label: 'P, the force on the scales from Bo' },
    { id: 'E', x: RIGHT - 12, y: seams.E - L - 6, w: 74, h: 56, label: 'E, the force on the Earth from Bo' },
  ];
}

type Props = { fig: PairsFig; tap?: TapProps; clock?: DrawClock; kept?: boolean };

export function PairsFigure({ fig, tap, kept = false }: Props) {
  const { p, enamel, shade, rim, sea, aqua, m } = useRig();
  const t = useOnceTime(1.3, !!fig.explode, !fig.explode || kept);
  const gap = 1 - Math.min(1, t / 0.6);
  const progress = Math.max(0, (t - 0.6) / 0.7);
  const labels = (id: keyof typeof seams) => {
    const x = id === 'N' || id === 'P' ? LEFT : RIGHT;
    const dy = id === 'N' || id === 'E' ? -1 : 1;
    return (
      <G key={id} opacity={Math.min(1, progress * 3)}>
        <ForceArrow x1={x} y1={seams[id]} x2={x} y2={seams[id] + dy * L * progress} color={p.force} width={4.5} />
        <Circle cx={x} cy={seams[id]} r={4.5} fill={p.force} />
        <Note x={x + 45} y={seams[id] + dy * L / 2 + 6} size={19} ink={p.forceText}>{id}</Note>
      </G>
    );
  };
  return (
    <G>
      <Note x={LEFT} y={24} size={18}>Contact</Note>
      <Note x={RIGHT} y={24} size={18}>Gravity</Note>
      <Path d="M167 11 V298" stroke={p.paperLine} strokeWidth={2} />
      {[LEFT, RIGHT].map(x => (
        <G key={x}>
          <Bo x={x} y={153} k={0.76} />
          <Path d={`M${x} 153 v${(x === LEFT ? 60 : 100) * (1 - gap)}`} stroke={p.muted} strokeWidth={1.4} strokeDasharray="4 5" />
        </G>
      ))}
      <G transform={`translate(0 ${-gap * 60})`}>
        <Rect x={21} y={213} width={120} height={46} rx={8} fill={shade} />
        <Rect x={21} y={213} width={120} height={39} rx={8} fill={enamel} />
        <Rect x={18} y={210} width={126} height={8} rx={4} fill={rim} />
        <Rect x={27} y={221} width={108} height={27} rx={7} fill={m.metal} />
      </G>
      <G transform={`translate(0 ${-gap * 100})`}>
        <Path d="M185 270 Q251 236 317 270Z" fill={sea} />
        <Path d="M185 269 Q237 241 289 259 Q256 253 245 265 H226 L224 262 L211 269Z" fill={aqua} />
      </G>
      <Note x={LEFT} y={291}>On scales</Note>
      <Note x={RIGHT} y={291}>On Earth</Note>
      {tap && <TapBoxes targets={pairsTargets()} tap={tap} />}
      {labels('N')}{labels('P')}{labels('W')}{labels('E')}
    </G>
  );
}
