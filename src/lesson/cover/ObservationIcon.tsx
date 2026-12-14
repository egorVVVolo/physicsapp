import Svg, { Path } from 'react-native-svg';
import type { Fig } from '@/content/types';
import { openingScene, type CoverScene } from './cover';

// Show what the button will trace, hold or measure. Use the same undo mark
// everywhere when the next tap will bring the original experiment back.
const paths: Record<CoverScene, string> = {
  inclinedRope: 'M3 19H21 M4 15L20 6 M13 4L20 6 18 13',
  crate: 'M6 7H21L17 3 M21 7L17 11 M15 17H3L7 13 M3 17L7 21',
  lift: 'M12 3V21 M8 7L12 3 16 7 M8 17L12 21 16 17',
  fall: 'M4 4H20 M12 8V21 M7 16L12 21 17 16',
  wall: 'M5 5V19 M19 5L9 12 19 19Z',
  collide: 'M3 8H11 M7 4V12 M13 16H21',
  spanner: 'M3 18H21L5 8 M6 14L5 8 11 7',
  broom: 'M3 12H21 M14 3V7 M14 10V14 M14 17V21',
  platform: 'M5 20V4L2 8 M5 4L8 8 M12 20L20 6 14 8 M20 6L21 12',
  kinetic: 'M3 12H14 M10 8L14 12 10 16 M20 5V19',
  cliff: 'M3 5Q17 5 21 20 M14 16L21 20 21 12',
  ride: 'M4 14A8 8 0 1 0 20 14 8 8 0 1 0 4 14 M12 14L16 10 M9 2H15 M12 2V6',
  tank: 'M3 4V20H21V4 M3 12Q6 9 9 12T15 12 21 12 M3 7H7 M3 16H7',
  tube: 'M8 7A4 4 0 1 0 16 7 4 4 0 1 0 8 7 M12 14V21 M8 17L12 21 16 17',
  spring: 'M4 5H15 M12 5V19 M9 19H20',
  wire: 'M3 12A9 9 0 1 0 21 12 9 9 0 1 0 3 12 M3 12H21 M7 8L3 12 7 16 M17 8L21 12 17 16',
  material: 'M4 19H20 M4 19L13 4V19',
  launcher: 'M3 4V20H21 M7 16L19 4',
};

export function ObservationIcon({ fig, reset, color }: { fig: Fig; reset: boolean; color: string }) {
  const scene = openingScene(fig);
  if (!scene) return null;
  const d = reset ? 'M9 5L4 10 9 15 M4 10H14A5 5 0 0 1 14 20H11' : paths[scene];
  return <Svg width={22} height={22} viewBox="0 0 24 24" aria-hidden>
    <Path d={d} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} />
  </Svg>;
}
