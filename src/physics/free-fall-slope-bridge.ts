import { gFromGradient } from './kinematics.ts';
import { gradient } from './motion-lab.ts';

/** This is a height gauge's additive zero offset, not a timing delay. */
export const heightZeroOffset = .10;
const actualGradient = 5;
export const readHeight = (timeSquared: number) => heightZeroOffset + actualGradient * timeSquared;

const makePoint = (label: 'A' | 'B', timeSquared: number) =>
  ({ label, timeSquared, height: readHeight(timeSquared) }) as const;
export const practicePoints = [makePoint('A', .10), makePoint('B', .30)] as const;

export const practiceSlope = (() => {
  const [a, b] = practicePoints;
  const rise = b.height - a.height;
  const run = b.timeSquared - a.timeSquared;
  const value = gradient(a.timeSquared, a.height, b.timeSquared, b.height);
  return { rise, run, value, gravity: gFromGradient(value), onePoint: a.height / a.timeSquared };
})();

// One coordinate system for the data, guide lines, rejected origin method and rise/run triangle.
export const plotX = (timeSquared: number) => 49 + 690 * timeSquared;
export const plotY = (height: number) => 164 - 75 * height;

export type AnalysisMethod = 'origin' | 'pair';
export type Bridge = Readonly<{
  stage: 'axis' | 'choose' | 'gradient' | 'gravity';
  selected?: AnalysisMethod;
  triedOrigin: boolean;
}>;
export const bridgeStart: Bridge = { stage: 'axis', triedOrigin: false };

export function pickMethod(state: Bridge, selected: AnalysisMethod): Bridge {
  if (state.stage !== 'choose' || (state.triedOrigin && selected === 'origin')) return state;
  return { ...state, selected };
}

export function advanceBridge(state: Bridge): Bridge {
  if (state.stage === 'axis') return { ...state, stage: 'choose' };
  if (state.stage === 'choose' && state.selected === 'origin') {
    return { stage: 'choose', triedOrigin: true };
  }
  if (state.stage === 'choose' && state.selected === 'pair') return { ...state, stage: 'gradient' };
  if (state.stage === 'gradient') return { ...state, stage: 'gravity' };
  return state;
}

export function graphOverlay(state: Bridge): 'none' | 'origin' | 'pair' {
  if (state.stage === 'gradient' || state.stage === 'gravity') return 'pair';
  return state.stage === 'choose' && state.triedOrigin ? 'origin' : 'none';
}
