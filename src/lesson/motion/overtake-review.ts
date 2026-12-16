import type { MotionResponseProjection } from '../../content/motion/response-display.ts';
import { overtakeWindow } from '../../physics/overtake-why.ts';
import { trainPass } from '../../physics/relative-motion.ts';
import type { Outcome } from '../../session/logic.ts';
import { checkMeasurement, readMeasurement } from '../../session/measurement.ts';

/** An absent object means the original text-only Why. An empty object means
 * the accepted result: draw only the actual instant when the rear is level. */
type OvertakeEvidence = { submittedSeconds?: number };

export function checkedOvertakeEvidence(
  screen: MotionResponseProjection, outcome: Outcome | undefined, checkedEntry: string | undefined,
): OvertakeEvidence | undefined {
  if (screen.workedExperiment !== 'overtake' || !outcome || !checkedEntry ||
      !('unit' in screen.answer) || screen.answer.unit !== 's' || screen.answer.value !== trainPass.duration) return;
  const time = readMeasurement(checkedEntry);
  // Keep the illustrated run on its measured scale; do not silently clamp a
  // typed answer and then call the altered snapshot the learner's own time.
  if (!time || time.unit !== 's' || time.value < overtakeWindow.first || time.value > overtakeWindow.last) return;
  const accepted = checkMeasurement(checkedEntry, screen.answer);
  if (outcome === 'revealed') return accepted ? undefined : { submittedSeconds: time.value };
  return accepted ? {} : undefined;
}

export function restoredOvertakeEvidence(
  screen: MotionResponseProjection, outcome: Outcome | undefined, savedEntry: string, lastWrong?: string,
): OvertakeEvidence | undefined {
  // A revealed outcome alone does not make the editor contents a checked
  // attempt. Prefer the actual recorded miss, even if a stale draft differs.
  return checkedOvertakeEvidence(screen, outcome, outcome === 'revealed' ? lastWrong : savedEntry);
}
