/** East and north are positive; signs, not just component magnitudes, matter. */
export type VectorPoint = { readonly east: number; readonly north: number };
export type AngleReference = 'east' | 'north';
type ReferenceAngle = { readonly degrees: number; readonly from: AngleReference };

const origin: VectorPoint = { east: 0, north: 0 };

/**
 * For an east reference, positive angles turn towards north. For a north reference
 * positive angles turn towards east. Angles may continue around the full circle.
 */
export function vectorFromAngle(magnitude: number, degrees: number, from: AngleReference = 'east'): VectorPoint {
  'worklet';
  const radians = (from === 'east' ? degrees : 90 - degrees) * (Math.PI / 180);
  const x = Math.cos(radians);
  const y = Math.sin(radians);
  return {
    east: Math.abs(x) < 1e-14 ? 0 : magnitude * x,
    north: Math.abs(y) < 1e-14 ? 0 : magnitude * y,
  };
}

/** Heading in degrees counterclockwise from east, or null when the vector is zero. */
export function describeVector(vector: VectorPoint) {
  'worklet';
  const { east, north } = vector;
  const magnitude = Math.hypot(east, north);
  const angle = Math.atan2(north, east) * (180 / Math.PI);
  const headingDegrees = magnitude === 0 ? null : ((angle + 360) % 360);
  return { magnitude, headingDegrees };
}

function add(a: VectorPoint, b: VectorPoint): VectorPoint {
  'worklet';
  return { east: a.east + b.east, north: a.north + b.north };
}

/** The second arrow moves from start→ghostEnd to join→end without rotating or resizing. */
export function buildVectorRoute(first: VectorPoint, second: VectorPoint, offset?: VectorPoint) {
  'worklet';
  const start = offset ?? origin;
  const join = add(start, first);
  const end = add(join, second);
  const ghostEnd = add(start, second);
  const resultant = add(first, second);
  return { start, join, end, first, second, ghostEnd, resultant, ...describeVector(resultant) };
}

export const routeExample = {
  ...buildVectorRoute(vectorFromAngle(4, 0), vectorFromAngle(3, 60)),
  unit: 'm',
} as const;

// 5 m north, then 4 m at 30° south of west on a different route.
export const routeTransfer = {
  ...buildVectorRoute(vectorFromAngle(5, 90), vectorFromAngle(4, 210)),
  unit: 'm',
} as const;

// Both axes use the same number of metres per paper centimetre.
export function routeDrawing(metresPerCm: 1 | 2) {
  const onPaper = ({ east, north }: VectorPoint) => ({ east: east / metresPerCm, north: north / metresPerCm });
  return buildVectorRoute(onPaper(routeTransfer.first), onPaper(routeTransfer.second));
}

const forceMagnitude = 12;
const forceReferences = [
  { degrees: 30, from: 'east' },
  { degrees: 60, from: 'north' },
] as const satisfies readonly ReferenceAngle[];

export const forceExample = {
  magnitude: forceMagnitude,
  unit: 'N',
  components: vectorFromAngle(forceMagnitude, forceReferences[0].degrees, forceReferences[0].from),
  references: forceReferences,
} as const;
