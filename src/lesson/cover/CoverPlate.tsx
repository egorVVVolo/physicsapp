import Svg from 'react-native-svg';
import type { LevelColor } from '@/theme/tokens';
import type { CoverScene } from './cover';
import { Lift, PaperCase, Pull, Resultant } from './ForcesPlate';
import { Broom, Collision, Spanner, Wall } from './MomentumPlate';
import { Bicycle, Car, Cliff, Platform } from './EnergyPlate';
import { Boat, Compressed, Graph, Spring, Tubes, Wire } from './MaterialsPlate';

const plates = {
  inclinedRope: Pull, crate: Resultant, lift: Lift, fall: PaperCase,
  wall: Wall, collide: Collision, spanner: Spanner, broom: Broom,
  platform: Platform, kinetic: Car, cliff: Cliff, ride: Bicycle,
  tank: Boat, tube: Tubes, spring: Spring, wire: Wire, material: Graph, launcher: Compressed,
};

export function CoverPlate({ scene, color, height }: { scene: CoverScene; color: LevelColor; height: number }) {
  const Drawing = plates[scene];
  return <Svg width="100%" height={height} viewBox="0 0 360 252" aria-hidden>
    <Drawing color={color} />
  </Svg>;
}
