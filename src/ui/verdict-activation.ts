// Check can be replaced by Try again/Continue under the same finger, even across a
// Frame remount. Remember just the timing and modality of the last primary action.
const tapWindow = 270;
let last: { time: number; pointer: boolean; cue?: boolean } | undefined;

export function recordPrimaryPress(input: object | undefined, web: boolean, now = performance.now()) {
  // Web keyboard and assistive-technology clicks have no pointer click count.
  const pointer = !!input && (web ? 'detail' in input && Number(input.detail) > 0 : 'pageX' in input);
  last = { time: now, pointer };
}

export function verdictActivation(now = performance.now()) {
  const age = last ? now - last.time : Infinity;
  return {
    lockMs: last?.pointer && age >= 0 ? Math.max(0, tapWindow - age) : 0,
    // Keep a restored review or an editor update from taking keyboard focus.
    moveFocus: !last?.pointer && age >= 0 && age < tapWindow,
  };
}

// A primary press can also be Start or Continue. Distinguish an actual answer
// cue from opening an old check without changing the tap lock or focus rules.
export function recordVerdictCue() {
  if (last) last.cue = true;
}

export function shouldStampVerdict(now = performance.now()) {
  return !!last?.cue && now >= last.time && now - last.time < tapWindow;
}
