// These three rigs have one adjustable measurement and one real constraint.
// Their limits are shared between the task text and the instrument. Compare
// unrounded readings, so a rounded label cannot silently change the ruling.
export const rampSlot = { push: 150, floor: 3, reducedPush: 140 } as const;

export function rampFit(force: number, rise: number, length: number) {
  const floor = Math.sqrt((length - rise) * (length + rise));
  const overForce = force > rampSlot.push + 1e-9;
  const overFloor = floor > rampSlot.floor + 1e-9;
  return { floor, overForce, overFloor, fits: !overForce && !overFloor,
    state: overForce && overFloor ? 'Neither fits' : overForce ? 'Push too high' : overFloor ? 'Needs more floor' : 'Fits both' };
}

export const chuteWindow = { min: 2, max: 3, slickFriction: 70 } as const;

export function slideFit(speed: number) {
  const fast = speed > chuteWindow.max + 1e-9, slow = speed < chuteWindow.min - 1e-9;
  const state = fast ? 'Too fast' : slow ? 'Too slow' : 'In range';
  return { fits: !fast && !slow, state };
}

export const liftSlot = { seconds: 18 } as const;

export function liftFit(time: number) {
  const fits = time <= liftSlot.seconds + 1e-9;
  return { fits, state: fits ? 'On time' : 'Over time' };
}
