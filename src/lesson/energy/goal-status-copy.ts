import { fixed } from '../../physics/format.ts';
import type { EnergyGoal, EnergyGoalEvidence } from './goal.ts';

type Copy = { visible: string; spoken: string };
type Status = Copy & { ready: boolean };

export function energyGoalCopy(goal: EnergyGoal, timing = false): Status {
  if (goal.kind === 'slide') {
    if (goal.status === 'Too fast') return {
      visible: 'Too fast. Lengthen.', spoken: 'Too fast. Lengthen the slide.', ready: false,
    };
    if (goal.status === 'Too slow') return {
      visible: 'Too slow. Shorten.', spoken: 'Too slow. Shorten the slide.', ready: false,
    };
    const speed = fixed(goal.reading, 2);
    return {
      visible: `In range · ${speed} m/s`, spoken: `In range. Exit speed ${speed} metres per second.`, ready: true,
    };
  }
  if (timing) return {
    visible: 'Watch the 1 s run.', spoken: 'One-second run not complete.', ready: false,
  };
  if (goal.status === 'Short') return {
    visible: 'Short. Speed up.', spoken: 'Short of the gate. Increase speed.', ready: false,
  };
  if (goal.status === 'Past gate') return {
    visible: 'Too far. Slow down.', spoken: 'Past the gate. Reduce speed.', ready: false,
  };
  const distance = fixed(goal.reading, 0);
  return {
    visible: `At gate · ${distance} m in ${goal.seconds} s`,
    spoken: `At the gate. ${distance} metres in one second.`, ready: true,
  };
}

// The question page can be understood without recalling a drawing from the
// previous part. These are givens, not workings or the new condition's result.
export function energyGoalEvidenceCopy(evidence: EnergyGoalEvidence): Copy {
  if (evidence.kind === 'slide') {
    const energy = fixed(evidence.initialEnergy, 0);
    return {
      visible: `${evidence.mass} kg · GPE drop ${energy} J`,
      spoken: `Ella's mass is ${evidence.mass} kilograms. Gravitational potential energy lost is ${energy} joules.`,
    };
  }
  const drag = fixed(evidence.drag, 1).replace(/\.0$/, '');
  return {
    visible: `${evidence.distance} m in ${evidence.seconds} s · ${drag} N drag`,
    spoken: `Recorded: ${evidence.distance} metres in one second, with ${drag} newtons of drag.`,
  };
}
