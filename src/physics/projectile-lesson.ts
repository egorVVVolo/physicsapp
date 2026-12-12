import { G, position } from './kinematics.ts';
import { flightTime, launchParts, type Launch } from './projectile.ts';

type Flight = {
  readonly angle: number; // degrees above east
  readonly ux: number; // m/s east
  readonly uy: number; // m/s up
  readonly depth: number; // metres below release
  readonly landingTime: number; // seconds
  readonly otherRoot: number; // seconds, at launch or before launch
  readonly range: number; // metres east
};

function fromLaunch(launch: Launch, g: number): Flight {
  const { ux, uy } = launchParts(launch);
  const landingTime = flightTime(launch, g); // Plus root: at impact uy − g t is negative.
  const otherRoot = (uy - Math.sqrt(uy * uy + 2 * g * launch.h)) / g;
  return { angle: launch.angle, ux, uy, depth: launch.h, landingTime, otherRoot, range: ux * landingTime };
}

/** Observe a common elapsed clock; once a body lands, its displayed position stays at impact. */
function sampleFlight(elapsed: number, flight: Flight, g: number) {
  'worklet';
  const time = Math.max(0, Math.min(elapsed, flight.landingTime));
  const landed = elapsed >= flight.landingTime;
  return {
    time,
    x: landed ? flight.range : flight.ux * time,
    y: landed && flight.depth > 0 ? -flight.depth
      : landed ? 0 : position(time, { s0: 0, u: flight.uy, a: -g }),
    landed,
  };
}

const shelfHeight = 1.8;
const shelfSpeed = 4;
const shelfGravity = 10;
const shelfLaunch = fromLaunch({ h: shelfHeight, u: shelfSpeed, angle: 0 }, shelfGravity);
const shelfDrop = fromLaunch({ h: shelfHeight, u: 0, angle: 0 }, shelfGravity);

export const shelfExperiment = {
  height: shelfHeight,
  horizontalSpeed: shelfSpeed,
  g: shelfGravity,
  landingTime: shelfLaunch.landingTime,
  range: shelfLaunch.range,
} as const;

/** Two bodies start at (0, 0) together with no vertical launch velocity or air resistance. */
export function sampleShelf(time: number) {
  'worklet';
  return { launched: sampleFlight(time, shelfLaunch, shelfGravity), dropped: sampleFlight(time, shelfDrop, shelfGravity) };
}

export const angleExperiment = { speed: 12, g: G, angles: [30, 60], depths: [0, 4] } as const;
export type LandingDepth = typeof angleExperiment.depths[number];

function makeComplementaryFlights(depth: LandingDepth) {
  const { speed, angles, g } = angleExperiment;
  return {
    shallow: fromLaunch({ h: depth, u: speed, angle: angles[0] }, g),
    steep: fromLaunch({ h: depth, u: speed, angle: angles[1] }, g),
  };
}

const levelFlights = makeComplementaryFlights(0);
const lowerFlights = makeComplementaryFlights(4);

export function complementaryFlights(depth: LandingDepth) {
  'worklet';
  if (depth === 0) return levelFlights;
  if (depth === 4) return lowerFlights;
  throw new RangeError('The comparison offers level landings or landings 4 m below launch');
}

export function sampleComplementary(time: number, depth: LandingDepth) {
  'worklet';
  const { shallow, steep } = complementaryFlights(depth);
  return { shallow: sampleFlight(time, shallow, G), steep: sampleFlight(time, steep, G) };
}

// Compare the part below launch height, starting at each ball’s own crossing time.
function extraDrop(level: Flight, lower: Flight) {
  return {
    startTime: level.landingTime,
    downwardSpeed: angleExperiment.g * level.landingTime - level.uy,
    extraTime: lower.landingTime - level.landingTime,
    extraRange: lower.range - level.range,
  };
}

export const extraDropEvidence = {
  rangeAtLaunchHeight: levelFlights.shallow.range,
  shallow: extraDrop(levelFlights.shallow, lowerFlights.shallow),
  steep: extraDrop(levelFlights.steep, lowerFlights.steep),
};

const releaseHeight = 0.800;
const trayHeight = 0.250;
const traySpeed = 2.40;
const minOffset = 0.76;
const maxOffset = 0.86;
const trayFlight = fromLaunch({ h: releaseHeight - trayHeight, u: traySpeed, angle: 0 }, G);

export const trayTransfer = {
  releaseHeight,
  trayHeight,
  horizontalSpeed: traySpeed,
  g: G,
  depth: trayFlight.depth,
  landingTime: trayFlight.landingTime,
  range: trayFlight.range,
  minOffset,
  maxOffset,
  landsInTray: trayFlight.range >= minOffset && trayFlight.range <= maxOffset,
} as const;

// Compare positions at rim height, not at a later collision with the floor.
// Only the horizontal speed changes; all three trials share the same vertical fall.
export const trayTrials = [2.10, traySpeed, 2.70].map(speed => {
  const time = trayTransfer.landingTime;
  const distance = speed * time;
  const location = distance < minOffset ? 'Short' : distance > maxOffset ? 'Beyond' : 'Inside';
  return { speed, time, distance, location } as const;
});

// A horizontal marker above release, not a landing surface. The ball passes it
// twice; a positive time alone cannot identify the requested crossing.
const markerLaunch = { ux: 4, uy: 10, gravity: 10, height: 3.75 } as const;

export function markerFlightAt(time: number) {
  return {
    x: markerLaunch.ux * time,
    height: position(time, { s0: 0, u: markerLaunch.uy, a: -markerLaunch.gravity }),
    vy: markerLaunch.uy - markerLaunch.gravity * time,
  };
}

const speedAtMarker = Math.sqrt(markerLaunch.uy ** 2 - 2 * markerLaunch.gravity * markerLaunch.height);
const markerPasses = ([-1, 1] as const).map(sign => {
  const time = (markerLaunch.uy + sign * speedAtMarker) / markerLaunch.gravity;
  return { time, ...markerFlightAt(time) };
});
export const markerFlight = {
  ...markerLaunch,
  landingTime: 2 * markerLaunch.uy / markerLaunch.gravity,
  passes: markerPasses,
  descending: markerPasses.find(pass => pass.vy < 0)!,
};
