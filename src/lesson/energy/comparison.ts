// The paired test is ungraded and never written to progress. Its fixed data
// come from the apparatus the student just used, not a second answer key.
import type { ExploreScreen } from '../../content/types.ts';
import { rampNumbers, rideGate, slideNumbers, testCarCap, winchWindow } from '../../figures/energy-layout.ts';
import { dragForce } from '../../physics/drag.ts';
import { kineticEnergy, potentialChange, speedFromKinetic } from '../../physics/energy.ts';
import { chuteWindow, liftSlot, rampFit, rampSlot } from '../../physics/energy-trials.ts';
import { fixed, signed } from '../../physics/format.ts';
import { G } from '../../physics/kinematics.ts';
import { liftSpeed, power } from '../../physics/power.ts';
import { liftWork, workDone } from '../../physics/work.ts';

export function comparison({ id, fig, slider }: ExploreScreen) {
  if (id === 'turn-pull' && fig.kind === 'platform') {
    return { kind: 'pull', force: fig.lanes[0].F, distance: fig.dist, start: 2,
      action: 'Test pulls', inspect: 2,
      observe: 'Watch the travel arrow and then read the work meters.',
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
  if (id === 'ramp' && fig.kind === 'ramp') {
    // Sample the continuous boundary as well: no slider tick reaches it.
    const edge = Math.hypot(fig.h, rampSlot.floor);
    const lengths = [2.8, edge, 3.6];
    return { kind: 'ramp', fig, lengths, start: 1, inspect: 2,
      action: `Try ${rampSlot.reducedPush} N`, title: `A ${rampSlot.reducedPush} N limit`, control: 'Ramp length',
      observe: `Choose a ramp length. The dashed line marks ${rampSlot.floor} m of floor.`,
      stops: [lengths[0] + ' m', 'At edge', lengths[2] + ' m'] } as const;
  }
  if (id === 'longer' && fig.kind === 'slide') {
    const lengths = [fig.L, slider.max - 0.5, slider.max];
    return { kind: 'slide', fig, lengths, start: 2, inspect: 0,
      action: `Try ${chuteWindow.slickFriction} N`, title: 'Two slide surfaces', control: 'Length of both slides',
      observe: 'Keep the drop fixed. Can the slick slide slow Ella to the dashed line?',
      stops: lengths.map(l => fixed(l, 1) + ' m') } as const;
  }
  if (id === 'heavier' && fig.kind === 'winch') {
    const useful = power(liftWork(fig.m, fig.h), fig.t);
    const capacity = fig.m * liftSlot.seconds / fig.t;
    const masses = [capacity / 4, capacity / 2, capacity];
    return { kind: 'winch', height: fig.h, useful, masses, start: 1, inspect: 2,
      action: 'Halve power', title: `${fig.h} m in ${liftSlot.seconds} s`, control: 'Mass on each lift',
      observe: `Which load uses all ${liftSlot.seconds} s at half power and still reaches the platform?`,
      stops: masses.map(m => m + ' kg') } as const;
  }
}

export type Comparison = NonNullable<ReturnType<typeof comparison>>;

function rampAt(rig: Extract<Comparison, { kind: 'ramp' }>, length: number) {
  const { F } = rampNumbers(rig.fig, length);
  const { floor } = rampFit(F, rig.fig.h, length);
  return { length, push: F, floor, rise: rig.fig.h, maxPush: rampSlot.reducedPush, edge: rampSlot.floor };
}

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
    case 'ramp': {
      const { push, floor } = rampAt(rig, value);
      return `Your ${fixed(value, 1)} m ramp needed ${fixed(push, 0)} N and ${fixed(floor, 2)} m of floor.`;
    }
    case 'slide':
      return `On the original ${fixed(value, 1)} m slide, Ella left at ${fixed(slideNumbers(rig.fig, value).v, 2)} m/s.`;
    case 'winch': {
      const lift = winchWindow(rig.height, liftSpeed(rig.useful, value));
      return `At full power your ${value} kg load ` + (lift.fits
        ? `arrived in ${fixed(lift.time, 1)} s.` : `rose ${fixed(lift.rise, 1)} m in ${liftSlot.seconds} s.`);
    }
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
    case 'ramp':
      return { kind: rig.kind, ...rampAt(rig, rig.lengths[i]) };
    case 'slide': {
      const length = rig.lengths[i];
      const { slickFriction, max } = chuteWindow;
      const slick = slideNumbers({ ...rig.fig, F: slickFriction }, length);
      return { kind: rig.kind, length, slickFriction, max, longest: rig.lengths[2],
        original: slideNumbers(rig.fig, length).v, slick: slick.v, heat: slick.heat };
    }
    case 'winch': {
      const mass = rig.masses[i];
      const lift = (watts: number) => winchWindow(rig.height, liftSpeed(watts, mass));
      return { kind: rig.kind, mass, height: rig.height, deadline: liftSlot.seconds,
        full: lift(rig.useful), half: lift(rig.useful / 2) };
    }
  }
}

export type Evidence = ReturnType<typeof evidence>;

/** Read the test's selected direction, not just its default. */
export function pullObservation(bearing: Extract<Evidence, { kind: 'pull' }>['bearing']) {
  return bearing === 90 ? 'Follow the upward travel arrows. Compare the two work meters.'
    : bearing === 180 ? 'The pulls stayed put. Read the signs after reversing travel.'
      : 'Read the work under each rightward arrow. Then choose Left.';
}


// The open camera rounds to whole joules. Only the working requires
// hundredths, and it always refers to the flash, not the scrubbed frame.
export function flashWorking(t: Extract<Evidence, { kind: 'drop' }>) {
  const each = potentialChange(t.mass, t.release / 2);
  return `At the flash each store holds ${fixed(each, 2)} J for the ${t.mass} kg stone and ${fixed(2 * each, 1)} J for the ${2 * t.mass} kg stone.`;
}
