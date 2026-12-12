import { acceleration, resultant } from './dynamics.ts';

// Horizontal forces only. All quantities are SI; right (east) is positive.
export type Cart = 'A' | 'B';
export type CartBoundary = Cart | 'A+B';
export type CartInput = Readonly<(
  { rear: 'A'; front: 'B' } | { rear: 'B'; front: 'A' }
) & { mass: Readonly<Record<Cart, number>>; handN: number }>;

export function cartInputs(rear: Cart = 'A'): CartInput {
  const order = rear === 'A' ? { rear, front: 'B' } as const : { rear, front: 'A' } as const;
  return { ...order, mass: { A: 0.60, B: 0.40 }, handN: 1.50 };
}

type Force<By extends string, On extends string> = Readonly<{ by: By; on: On; n: number }>;

function reciprocal<By extends string, On extends string>({ by, on, n }: Force<By, On>): Force<On, By> {
  return { by: on, on: by, n: n === 0 ? 0 : -n };
}

/**
 * The carts stay in contact on a smooth level track. Only the hand drives the pair.
 * On the front cart alone, contact supplies the entire horizontal resultant.
 * Keep both recipient vectors for inspection, not as extra forces on the pair.
 */
export function solveCarts(input: CartInput, boundary: CartBoundary) {
  const { rear, front, mass, handN } = input;
  const totalMass = mass.A + mass.B;
  const targetMass = boundary === 'A+B' ? totalMass : mass[boundary];
  const a = acceleration(handN, totalMass);
  const contactN = resultant(mass[front], a);
  const hand = { by: 'hand', on: rear, n: handN } as const;
  const onFront = { by: rear, on: front, n: contactN } as const;
  const onRear = reciprocal(onFront);
  const external: readonly Force<Cart | 'hand', Cart>[] =
    boundary === 'A+B' ? [hand] : boundary === front ? [onFront] : [hand, onRear];
  const netN = external.reduce((sum, force) => sum + force.n, 0);
  return { a, totalMass, targetMass, netN, contactN, external, contacts: [onFront, onRear] } as const;
}

export type CartSolution = ReturnType<typeof solveCarts>;

export type TransferInput = Readonly<(
  { body: 'parcel'; support: 'tray' } | { body: 'suitcase'; support: 'floor' }
) & { mass: number; t0: number; t1: number; v0: number; v1: number }>;
export type TransferId = TransferInput['body'];
export type TransportBody = TransferId | TransferInput['support'];
export type Direction = 'east' | 'west';

export const transferInputs = {
  parcel: { body: 'parcel', support: 'tray', mass: 2.5, t0: 0, t1: 2.0, v0: -0.60, v1: -2.20 },
  suitcase: { body: 'suitcase', support: 'floor', mass: 3.0, t0: 0, t1: 1.0, v0: 3.0, v1: 2.5 },
} as const satisfies Record<TransferId, TransferInput>;

/**
 * Straight velocity trace of the level support. With no slip, the load shares its
 * acceleration. Only its underside touches the support; ignore air resistance.
 * The drive acts on the support, never directly on the load, so static friction
 * alone provides the load's horizontal resultant. Its partner acts on the support.
 */
export function solveTransfer({ body, support, mass, t0, t1, v0, v1 }: TransferInput) {
  const dt = t1 - t0;
  const dv = v1 - v0;
  const a = dv / dt;
  const force = { by: support, on: body, n: resultant(mass, a) } as const;
  return { dt, dv, a, force, partner: reciprocal(force) } as const;
}

export type TransferSolution = ReturnType<typeof solveTransfer>;

export type TransferAnswer = {
  magnitude?: number;
  direction?: Direction;
  partnerOn?: TransportBody;
  partnerDirection?: Direction;
};

export type TransferVerdict = 'incomplete' | 'format' | 'magnitude' | 'final-velocity'
  | 'acceleration' | 'velocity-change' | 'direction' | 'partner-on' | 'partner-direction' | 'correct';

const directionOf = (n: number): Direction => n > 0 ? 'east' : 'west';

/** The editor parses units first. A magnitude is positive; each diagram carries its own direction. */
export function assessTransfer(input: TransferInput, answer: TransferAnswer): TransferVerdict {
  const { magnitude, direction, partnerOn, partnerDirection } = answer;
  if (magnitude === undefined || !direction || !partnerOn || !partnerDirection) return 'incomplete';
  if (!Number.isFinite(magnitude) || magnitude <= 0) return 'format';
  const { dt, dv, a, force, partner } = solveTransfer(input);
  // Inclusive ±0.001 N with floating-point slack. A zero force has no arrow to direct.
  const matches = (n: number) => n !== 0 && Math.abs(magnitude - Math.abs(n)) <= 0.001 + 1e-9;
  if (!matches(force.n)) {
    // A numerical match suggests a cue, not a diagnosis. At Δt = 1 s two cues coincide.
    const candidates = [
      ['final-velocity', input.mass * input.v1 / dt],
      ['acceleration', a],
      ['velocity-change', dv],
    ] as const;
    const cues = candidates.filter(([, value]) => matches(value));
    return cues.length === 1 ? cues[0][0] : 'magnitude';
  }
  if (direction !== directionOf(force.n)) return 'direction';
  if (partnerOn !== partner.on) return 'partner-on';
  if (partnerDirection !== directionOf(partner.n)) return 'partner-direction';
  return 'correct';
}
