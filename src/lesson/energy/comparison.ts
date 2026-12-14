// The paired test is ungraded and never written to progress. Its fixed data
// come from the apparatus the student just used, not a second answer key.
import type { ExploreScreen } from '../../content/types.ts';
import { rideGate, testCarCap } from '../../figures/energy-layout.ts';
import { dragForce } from '../../physics/drag.ts';
import { kineticEnergy, potentialChange, speedFromKinetic } from '../../physics/energy.ts';
import { fixed, signed } from '../../physics/format.ts';
import { G } from '../../physics/kinematics.ts';
import { power } from '../../physics/power.ts';
import { workDone } from '../../physics/work.ts';

export function comparison({ id, fig }: ExploreScreen) {
  if (id === 'turn-pull' && fig.kind === 'platform') {
    return { kind: 'pull', force: fig.lanes[0].F, distance: fig.dist, start: 2,
      action: 'Test pulls', inspect: 2,
      observe: 'Read both meters for the same rightward trip. Now reverse the trip.',
      title: `Move both ${fig.dist} m`, control: 'Direction of travel', stops: ['Left', 'Up', 'Right'] } as const;
  }
  if (id === 'test-track' && fig.kind === 'kinetic') {
    const cap = testCarCap(fig);
    if (!cap) return;
    const top = (m: number) => Math.floor(speedFromKinetic(m, cap));
    const speeds = [top(fig.m), top(fig.m / 2), top(fig.m / 2) + 1];
    return { kind: 'barrier', cap, mass: fig.m, speeds, start: 1,
      action: 'Test cars', inspect: 0,
      observe: 'Watch the 200 kg bar. How fast can you go without crossing the dashed line?',
      title: 'One speed, two cars', control: 'Set both speeds', stops: speeds.map(v => v + ' m/s') } as const;
  }
  if (id === 'drop-bench' && fig.kind === 'cliff' && fig.u === 0) {
    return { kind: 'drop', height: fig.h, mass: fig.m, start: 1,
      action: 'Drop both', inspect: 0,
      observe: 'Look for the frame where both readings match for one stone. Check the other stone.',
      title: 'Two stones, one flash', control: 'Inspect the fall', stops: ['Before', 'Flash', 'After'] } as const;
  }
  if (id === 'gate-pair' && fig.kind === 'ride') {
    const distance = rideGate(fig);
    if (!distance) return;
    const onTime = distance; // At this speed in m/s the first gate takes one second.
    const speeds = [onTime / 4, onTime / 2, onTime];
    return { kind: 'gates', k: fig.k, distance, speeds, start: 2,
      action: 'Ride both', inspect: 2,
      observe: 'Each block lasts 1 s. Compare the work in one block with the work for the whole trip.',
      title: 'Two gates, one pace', control: 'Set the riding speed', stops: speeds.map(v => v + ' m/s') } as const;
  }
}

export type Comparison = NonNullable<ReturnType<typeof comparison>>;

// A record of the actual last setting, even if the learner skipped the requested target.
export function reading(rig: Comparison, value: number) {
  switch (rig.kind) {
    case 'pull':
      return `At ${value}° over ${rig.distance} m right, the pull did ${signed(workDone(rig.force, rig.distance, value), 0)} J.`;
    case 'barrier':
      return `At ${value} m/s the ${rig.mass} kg car carried ${fixed(kineticEnergy(rig.mass, value) / 1000, 1)} kJ.`;
    case 'drop':
      return `Your ${fixed(value, 2)} s frame was ${value < Math.sqrt(rig.height / G) ? 'before' : 'after'} the flash.`;
    case 'gates':
      return `At ${value} m/s you rode ${value} m in 1 s against ${dragForce(rig.k, value)} N of drag.`;
  }
}

export function evidence(rig: Comparison, index: number) {
  const i = Number.isInteger(index) && index >= 0 && index < rig.stops.length ? index : rig.start;
  switch (rig.kind) {
    case 'pull': {
      // Both rope directions are measured from the right, not from travel.
      const bearing = [180, 90, 0][i];
      const byRope = (angle: number) => workDone(rig.force, rig.distance, angle - bearing);
      return { kind: rig.kind, bearing, left: byRope(60), right: byRope(120), distance: rig.distance, force: rig.force };
    }
    case 'barrier': {
      const speed = rig.speeds[i];
      return { kind: rig.kind, speed, cap: rig.cap, mass: rig.mass,
        heavy: kineticEnergy(rig.mass, speed), light: kineticEnergy(rig.mass / 2, speed) };
    }
    case 'drop': {
      // Freeze 1 m either side of the midpoint for this 10 m drop. Compute
      // the true time, not the next slider tick: g t²/2 is the distance fallen.
      const time = Math.sqrt(2 * rig.height * [0.4, 0.5, 0.6][i] / G);
      const height = rig.height - G * time ** 2 / 2;
      const stores = (m: number) => ({ potential: potentialChange(m, height), kinetic: kineticEnergy(m, G * time) });
      return { kind: rig.kind, time, height, release: rig.height, mass: rig.mass,
        light: stores(rig.mass), heavy: stores(rig.mass * 2) };
    }
    case 'gates': {
      const speed = rig.speeds[i];
      const drag = dragForce(rig.k, speed);
      const trip = (distance: number) => ({ distance, time: distance / speed, work: workDone(drag, distance) });
      const near = trip(rig.distance), far = trip(2 * rig.distance);
      return { kind: rig.kind, drag, speed, near, far, power: power(near.work, near.time) };
    }
  }
}

export type Evidence = ReturnType<typeof evidence>;

// The open camera rounds to whole joules. Only the working requires
// hundredths, and it always refers to the flash, not the scrubbed frame.
export function flashWorking(t: Extract<Evidence, { kind: 'drop' }>) {
  const each = potentialChange(t.mass, t.release / 2);
  return `At the flash each store holds ${fixed(each, 2)} J for the ${t.mass} kg stone and ${fixed(2 * each, 1)} J for the ${2 * t.mass} kg stone.`;
}
