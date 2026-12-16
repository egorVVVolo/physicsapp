import type { ExploreScreen } from '../../content/types.ts';
import { gateResult, rideGate, slideNumbers } from '../../figures/energy-layout.ts';
import { dragForce } from '../../physics/drag.ts';
import { chuteWindow, slideFit } from '../../physics/energy-trials.ts';

type SlideEvidence = { kind: 'slide'; mass: number; initialEnergy: number; exitSpeed: number };
type GateEvidence = { kind: 'gate'; distance: number; seconds: 1; drag: number };
export type EnergyGoalEvidence = SlideEvidence | GateEvidence;

export type EnergyGoal =
  | { kind: 'slide'; fits: boolean; status: ReturnType<typeof slideFit>['state'];
      reading: number; min: number; max: number; evidence: SlideEvidence }
  | { kind: 'gate'; fits: boolean; status: ReturnType<typeof gateResult>;
      reading: number; distance: number; seconds: 1; evidence: GateEvidence };

/** Only these two existing investigations establish a measured baseline for a new question. */
export function energyGoal(lessonId: string, { id, fig }: ExploreScreen, value: number): EnergyGoal | undefined {
  if (lessonId === 'conservation' && id === 'longer' && fig.kind === 'slide') {
    const { v, ep } = slideNumbers(fig, value);
    const fit = slideFit(v);
    return { kind: 'slide', reading: v, fits: Number.isFinite(v) && fit.fits, status: fit.state,
      min: chuteWindow.min, max: chuteWindow.max,
      evidence: { kind: 'slide', mass: fig.m, initialEnergy: ep, exitSpeed: v } };
  }
  if (lessonId === 'power' && id === 'gate-pair' && fig.kind === 'ride' && fig.perSecond && fig.compare === undefined) {
    const distance = rideGate(fig);
    if (distance === undefined || !Number.isFinite(distance) || distance <= 0) return;
    const seconds = 1;
    const reading = value * seconds;
    const status = gateResult(distance, reading);
    return { kind: 'gate', reading, distance, seconds, status, fits: status === 'At gate',
      evidence: { kind: 'gate', distance: reading, seconds, drag: dragForce(fig.k, value) } };
  }
}

/** A matching speed predicts arrival; the same clip must actually finish to commit it. */
export function canCommitEnergyGoal(goal: EnergyGoal | undefined, gateObserved: boolean) {
  return !!goal?.fits && (goal.kind === 'slide' || gateObserved);
}
