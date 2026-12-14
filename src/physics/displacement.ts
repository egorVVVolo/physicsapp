export type Point = readonly [east: number, north: number];
export type Route = readonly [Point, Point, ...Point[]];

export const directRoute = [[0, 0], [12, 0]] as const satisfies readonly Point[];
export const detourRoute = [[0, 0], [0, 4], [12, 4], [12, 0]] as const satisfies readonly Point[];
export const shortDetour = [detourRoute[0], [0, 2], [12, 2], detourRoute[3]] as const satisfies Route;
export const harbourTime = 4;
export const eastPositions = { start: 2, finish: 14 };
export const recallTrip = { start: -6, turn: 9, finish: 2 };
export const inspectionTrip = { start: 4, turn: -8, finish: -2, time: 6 };
export const turnChallenge = { finish: 6, distance: 14 };

export function routeDistance(route: Route) {
  return route.slice(1).reduce((total, point, i) => total + Math.hypot(point[0] - route[i][0], point[1] - route[i][1]), 0);
}

/** Sample a fixed path by distance travelled so visual speed is constant along its segments. */
export function routePosition(route: Route, metres: number) {
  'worklet';
  let remaining = Math.max(0, metres);
  for (let i = 1; i < route.length; i++) {
    const [east, north] = route[i - 1];
    const dx = route[i][0] - east;
    const dy = route[i][1] - north;
    const length = Math.hypot(dx, dy);
    if (remaining <= length || i === route.length - 1) {
      const fraction = Math.min(1, remaining / length);
      return { east: east + dx * fraction, north: north + dy * fraction };
    }
    remaining -= length;
  }
  return { east: route[0][0], north: route[0][1] };
}

export function lineDisplacement(start: number, finish: number, eastPositive = true) {
  return (eastPositive ? 1 : -1) * (finish - start);
}

export const inspectionDistance = Math.abs(inspectionTrip.turn - inspectionTrip.start) + Math.abs(inspectionTrip.finish - inspectionTrip.turn);
export const inspectionDisplacement = lineDisplacement(inspectionTrip.start, inspectionTrip.finish);
export const challengeTurn = (turnChallenge.distance + turnChallenge.finish) / 2;
