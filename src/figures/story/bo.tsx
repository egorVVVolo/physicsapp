// The story of "The push from the floor" (prototypes/archive/v6-lesson-visuals.html, approved 30 Nov): Bo, a 60 kg panda,
// takes the bathroom scales into a lift. Drawn like a textbook picture: flat facets with no outlines, greys and one
// violet, straight on the page. Blue stays the force's colour. Bo's face shows how hard the scales are pushing, so
// a figure may only change it where the answer is already on the sheet.
import { useEffect, useState } from 'react';
import { Circle, Ellipse, G as Group, Line, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import type { Mood } from './mood';

const light = {
  shaft: '#F6F6F8', rail: '#D6D7DD', slab: '#CBCCD3',
  carIn: '#EEEAFC', carDeep: '#DDD5F8', carSide: '#6B4BD8',
  steel: '#CDD0D8', steelDk: '#9A9FAC', steelLt: '#E7E9EE', lcd: '#FFFFFF', lcdText: '#16181D',
  fur: '#EFF0F3', furShade: '#DBDDE4', black: '#32353F', black2: '#4A4E5B', blush: '#F3B7A6',
};
export type StoryColors = typeof light;

const dark: StoryColors = {
  shaft: '#171B22', rail: '#2C313D', slab: '#363B48',
  carIn: '#262042', carDeep: '#312955', carSide: '#6F55D6',
  steel: '#5C6375', steelDk: '#7C8396', steelLt: '#7B8296', lcd: '#0D0F14', lcdText: '#F1F3F6',
  fur: '#E4E7EE', furShade: '#C9CDD9', black: '#3D4150', black2: '#585E70', blush: '#C98F82',
};

export function useStory(): StoryColors {
  return useTheme().dark ? dark : light;
}

/** True for a moment every few seconds, while `on`. */
export function useBlink(on: boolean): boolean {
  const [shut, setShut] = useState(false);
  useEffect(() => {
    if (!on) return;
    let reopen: ReturnType<typeof setTimeout> | undefined;
    const every = setInterval(() => {
      setShut(true);
      reopen = setTimeout(() => setShut(false), 150);
    }, 3400);
    return () => {
      clearInterval(every);
      clearTimeout(reopen);
      setShut(false);
    };
  }, [on]);
  return on && shut;
}

type Pts = number[][];
const dOf = (pts: Pts) => `M${pts.map(([x, y]) => `${x},${y}`).join(' L')}Z`;
const mirror = (pts: Pts): Pts => pts.map(([x, y]) => [-x, y]);
const SIDES = [-1, 1];

/** A facet with softly rounded corners: filled and stroked in one colour. */
function Soft({ pts, fill, w = 7 }: { pts: Pts; fill: string; w?: number }) {
  return <Path d={dOf(pts)} fill={fill} stroke={fill} strokeWidth={w} strokeLinejoin="round" />;
}

const BODY: Pts = [[-36, -10], [-40, -42], [-28, -70], [28, -70], [40, -42], [36, -10], [22, -3], [-22, -3]];
const BODY_SHADE: Pts = [[24, -5], [36, -12], [40, -42], [29, -68], [17, -66], [27, -40], [24, -14]];
const BAND: Pts = [[-30, -70], [30, -70], [22, -57], [-22, -57]];
const ARM: Pts = [[-28, -68], [-43, -47], [-37, -27], [-20, -20], [-12, -27], [-16, -37], [-24, -40], [-24, -49], [-10, -60]];
const FOOT: Pts = [[-48, -22], [-34, -31], [-18, -24], [-16, -8], [-28, -2], [-45, -6]];
const HEAD: Pts = [[-23, -127], [23, -127], [40, -110], [43, -88], [29, -69], [11, -63], [-11, -63], [-29, -69], [-43, -88], [-40, -110]];
const HEAD_SHADE: Pts = [[24, -128], [40, -111], [43, -88], [29, -68], [20, -69], [34, -90], [32, -110]];

/** How tall Bo stands from the seat to the top of the ears, at k = 1. */
export const BO_H = 142;

/** Bo, sitting: (x, y) is the middle of the seat. */
export function Bo({ x, y, k = 1, mood = 'calm', blink = false }: { x: number; y: number; k?: number; mood?: Mood; blink?: boolean }) {
  const c = useStory();
  // pressed down Bo spreads a little; going light Bo stretches up
  const sx = mood === 'heavy' ? 1.07 : mood === 'light' ? 0.97 : 1;
  const sy = mood === 'heavy' ? 0.91 : mood === 'light' ? 1.05 : 1;
  const ear = mood === 'light' ? 4 : mood === 'heavy' ? -4 : 0;
  const line = (d: string, color: string, width: number) => (
    <Path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
  );
  const eyeR = mood === 'light' ? 6.6 : 4.8;
  const pupil = mood === 'light' ? 2.6 : 3;
  return (
    <Group transform={`translate(${x} ${y}) scale(${(k * sx).toFixed(3)} ${(k * sy).toFixed(3)})`}>
      <Soft pts={BODY} fill={c.fur} />
      <Path d={dOf(BODY_SHADE)} fill={c.furShade} />
      {/* the black band over the shoulders, the arms resting on the belly, the feet in front */}
      <Soft pts={BAND} fill={c.black} w={5} />
      <Soft pts={ARM} fill={c.black} w={6} />
      <Soft pts={mirror(ARM)} fill={c.black} w={6} />
      <Soft pts={FOOT} fill={c.black} w={8} />
      <Soft pts={mirror(FOOT)} fill={c.black} w={8} />
      {SIDES.map((m) => (
        <Group key={m}>
          <Ellipse cx={m * 31} cy={-12} rx={8} ry={6.5} fill={c.black2} />
          <Circle cx={m * 31 - 9} cy={-23} r={2.8} fill={c.black2} />
          <Circle cx={m * 31} cy={-25} r={2.8} fill={c.black2} />
          <Circle cx={m * 31 + 9} cy={-23} r={2.8} fill={c.black2} />
          <Circle cx={m * 32} cy={-126 - ear} r={14} fill={c.black} />
          <Circle cx={m * 32} cy={-126 - ear} r={6} fill={c.black2} />
        </Group>
      ))}
      <Soft pts={HEAD} fill={c.fur} w={9} />
      <Path d={dOf(HEAD_SHADE)} fill={c.furShade} />
      {/* the eye patches, lower on the outside */}
      {SIDES.map((m) => (
        <Ellipse key={m} cx={m * 18} cy={-94} rx={11.5} ry={14.5} transform={`rotate(${m * -34} ${m * 18} -94)`} fill={c.black} />
      ))}
      {mood === 'heavy' ? (
        line('M-22,-100 L-13,-95 L-22,-91 M22,-100 L13,-95 L22,-91', '#FFFFFF', 3)
      ) : blink ? (
        line('M-21,-95 Q-16,-91 -11,-95 M11,-95 Q16,-91 21,-95', '#FFFFFF', 2.6)
      ) : (
        <Group>
          {SIDES.map((m) => (
            <Group key={m}>
              <Circle cx={m * 15.5} cy={-96} r={eyeR} fill="#FFFFFF" />
              <Circle cx={m * 15} cy={-95.4} r={pupil} fill="#16181D" />
              <Circle cx={m * 15 + 1.3} cy={-96.8} r={1.1} fill="#FFFFFF" />
            </Group>
          ))}
        </Group>
      )}
      <Circle cx={-30} cy={-77} r={5.5} fill={c.blush} />
      <Circle cx={30} cy={-77} r={5.5} fill={c.blush} />
      <Soft pts={[[-6, -83], [6, -83], [0, -77]]} fill={c.black} w={3.5} />
      {mood === 'light' ? (
        <Ellipse cx={0} cy={-69.5} rx={4.6} ry={5.4} fill={c.black} />
      ) : mood === 'heavy' ? (
        line('M-9,-70 q4.5,-4 9,0 q4.5,4 9,0', c.black, 2.4)
      ) : (
        line('M0,-77 V-73.5 M-7.5,-73 Q-3.5,-68.5 0,-73.5 Q3.5,-68.5 7.5,-73', c.black, 2.4)
      )}
    </Group>
  );
}

/** Little marks beside Bo's head while the scales push more, or less, than at rest. */
export function BoFeeling({ x, y, k = 1, mood }: { x: number; y: number; k?: number; mood: Mood }) {
  const c = useStory();
  if (mood === 'calm') return null;
  const marks: Pts =
    mood === 'heavy'
      ? [[-55, -116, -66, -120], [-56, -101, -69, -101], [55, -116, 66, -120], [56, -101, 69, -101]]
      : [[-48, -142, -56, -154], [0, -147, 0, -161], [48, -142, 56, -154]];
  return (
    <Group>
      {marks.map(([x1, y1, x2, y2]) => (
        <Line key={`${x1} ${y1}`} x1={x + x1 * k} y1={y + y1 * k} x2={x + x2 * k} y2={y + y2 * k} stroke={c.steelDk} strokeWidth={3 * Math.max(0.6, k)} strokeLinecap="round" />
      ))}
    </Group>
  );
}

/**
 * Bathroom scales: the bottom of the body is at `y`, the top plate is `height` above it, `width` across the top.
 * The display is drawn by the figure itself (its numbers count, and use the figures' lettering).
 */
export function BoScales({ x, y, width = 116, height = 24 }: { x: number; y: number; width?: number; height?: number }) {
  const c = useStory();
  const w = width / 2;
  const top = y - height;
  const flare = width * 0.05;
  return (
    <Group>
      <Path d={dOf([[x - w, top], [x + w, top], [x + w + flare, y], [x - w - flare, y]])} fill={c.steel} />
      <Path d={dOf([[x + w * 0.74, top], [x + w, top], [x + w + flare, y], [x + w * 0.74 + flare, y]])} fill={c.steelDk} />
      <Rect x={x - w - 1} y={top - 4} width={width + 2} height={6} rx={3} fill={c.steelLt} />
    </Group>
  );
}

/** The lift's car, cut open at the front: top left (x, y). Its floor line is 8 above the bottom edge. */
export function Cabin({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const c = useStory();
  const t = 7;
  const left = x + t;
  const inW = w - 2 * t;
  const floor = y + h - t;
  const deep = Math.min(18, inW * 0.13);
  return (
    <Group>
      <Rect x={x} y={y} width={w} height={h} rx={10} fill={c.carSide} />
      <Rect x={left} y={y + t} width={inW} height={h - 2 * t} rx={3} fill={c.carIn} />
      {/* the side wall and the floor going back */}
      <Path d={dOf([[left, y + t], [left + deep, y + t + deep * 0.8], [left + deep, floor - deep * 1.4], [left, floor]])} fill={c.carDeep} />
      <Path d={dOf([[left, floor], [left + deep, floor - deep * 1.4], [left + inW - deep, floor - deep * 1.4], [left + inW, floor]])} fill={c.carDeep} />
    </Group>
  );
}
