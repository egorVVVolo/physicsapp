import type { ComponentType } from 'react';
import Svg from 'react-native-svg';
import type { LevelColor } from '@/theme/tokens';
import type { CoverScene } from './cover';
import { Lift, PaperCase, Pull, Resultant } from './ForcesPlate';
import { Broom, Collision, Spanner, Wall } from './MomentumPlate';
import { Bicycle, Car, Cliff, Platform } from './EnergyPlate';
import { Boat, Compressed, Graph, Spring, Tubes, Wire } from './MaterialsPlate';

// Fit the actual drawing, including the first and last positions of moving
// bodies. Keep the physics in one coordinate system: never stretch an axis.
type Plate = ComponentType<{ color: LevelColor; height: number }>;
const plates: Record<CoverScene, [Plate, string]> = {
  inclinedRope: [Pull, '9 28 342 192'],
  crate: [Resultant, '9 42 342 202'],
  lift: [Lift, '12 10 336 230'],
  fall: [PaperCase, '22 8 316 218'],
  wall: [Wall, '-4 -1 366 230'],
  collide: [Collision, '-1 43 364 166'],
  spanner: [Spanner, '5 29 300 196'],
  broom: [Broom, '4 27 347 188'],
  platform: [Platform, '9 0 342 238'],
  kinetic: [Car, '2 37 353 175'],
  cliff: [Cliff, '6 0 348 242'],
  ride: [Bicycle, '8 28 345 192'],
  tank: [Boat, '25 24 310 210'],
  tube: [Tubes, '42 12 276 224'],
  spring: [Spring, '17 3 326 228'],
  wire: [Wire, '17 5 326 248'],
  material: [Graph, '18 0 328 244'],
  launcher: [Compressed, '15 39 333 165'],
};

export function CoverPlate({ scene, color, height }: { scene: CoverScene; color: LevelColor; height: number }) {
  const [Drawing, viewBox] = plates[scene];
  return <Svg width="100%" height={height} viewBox={viewBox} aria-hidden>
    <Drawing color={color} height={height} />
  </Svg>;
}
