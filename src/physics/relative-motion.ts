export type MotionFrame = 'platform' | 'carriage';

export type TrainSetup = {
  readonly trainVelocity: number;
  readonly passengerRelativeVelocity: number;
  readonly passengerStart: number;
  readonly lampStart: number;
};

type Reading = { position: number; velocity: number };
export type FrameSample = { train: Reading; passenger: Reading; lamp: Reading };

export const trainExample: TrainSetup = {
  trainVelocity: 4,
  passengerRelativeVelocity: -1,
  passengerStart: 2,
  lampStart: 8,
};

/**
 * Both cameras sample the same time (s). Their origins coincide at t = 0.
 * Positions are in metres and velocities in m/s, with east positive in both frames.
 */
export function frameSample(time: number, frame: MotionFrame, train?: TrainSetup): FrameSample {
  'worklet';
  const setup = train ?? trainExample;
  const observerVelocity = frame === 'carriage' ? setup.trainVelocity : 0;
  const trainVelocity = setup.trainVelocity - observerVelocity;
  const passengerVelocity = trainVelocity + setup.passengerRelativeVelocity;
  const lampVelocity = 0 - observerVelocity;
  return {
    train: { position: trainVelocity * time, velocity: trainVelocity },
    passenger: { position: setup.passengerStart + passengerVelocity * time, velocity: passengerVelocity },
    lamp: { position: setup.lampStart + lampVelocity * time, velocity: lampVelocity },
  };
}

/** Start and finish in the same camera. The two samples never mix coordinate systems. */
export function frameInterval(frame: MotionFrame, elapsed: number, setup: TrainSetup = trainExample) {
  const start = frameSample(0, frame, setup);
  const end = frameSample(elapsed, frame, setup);
  const compare = (subject: 'passenger' | 'lamp') => ({
    start: start[subject].position,
    end: end[subject].position,
    change: end[subject].position - start[subject].position,
  });
  return { passenger: compare('passenger'), lamp: compare('lamp') };
}

const observerVelocity = -5;
const bodyRelativeVelocity = 2;

/** Transfer problem: use an observer's signed reading to recover platform velocity. */
export const observerTransfer = {
  observerVelocity,
  bodyRelativeVelocity,
  bodyPlatformVelocity: bodyRelativeVelocity + observerVelocity,
  lampRelativeVelocity: 0 - observerVelocity,
} as const;

export type CourierCamera = 'platform' | 'cart';

/** Two synchronised exposures as the cart and courier pass the platform lamp.
 * The clocks, spatial scale and positive direction are the same in both views. */
export function courierFilm(camera: CourierCamera) {
  const elapsed = 2;
  const setup: TrainSetup = {
    trainVelocity: observerTransfer.observerVelocity,
    passengerRelativeVelocity: observerTransfer.bodyRelativeVelocity,
    passengerStart: 0, lampStart: 0,
  };
  const end = frameSample(elapsed, camera === 'platform' ? 'platform' : 'carriage', setup);
  return { elapsed, start: { lamp:0, cart:0, courier:0 },
    end: { lamp:end.lamp.position, cart:end.train.position, courier:end.passenger.position } };
}

/** One shared ground axis. The train front reaches the cyclist at x=0, t=0. */
const length = 60, trainSpeed = 15, cyclingSpeed = 5;
const gain = trainSpeed - cyclingSpeed;
export const trainPass = { length, trainSpeed, cyclingSpeed, gain, duration: length / gain } as const;

export function passingFrame(elapsed: number) {
  const front = trainPass.trainSpeed * elapsed;
  return { rear: front - trainPass.length, front, cyclist: trainPass.cyclingSpeed * elapsed };
}
