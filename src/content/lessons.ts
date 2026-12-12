// All lessons that can be played, by id. The course map (course.ts) lists the rest as "Soon".
// Every string passes through keepUnitsIn, so a number never parts from its unit at a line end (units.ts),
// and the wrong answers get the misconception each stands for (mistakes.ts).
import { motionLessons } from './motion/index.ts';
import { collisions } from './collisions.ts';
import { densityAndUpthrust } from './density-and-upthrust.ts';
import { drawingTheForces } from './drawing-the-forces.ts';
import { forceAndAcceleration } from './force-and-acceleration.ts';
import { fallingThroughAir } from './falling-through-air.ts';
import { hookesLaw } from './hookes-law.ts';
import { keepingBalance } from './keeping-balance.ts';
import { kineticAndPotentialEnergy } from './kinetic-and-potential-energy.ts';
import { momentumLesson } from './momentum.ts';
import { normalReaction } from './normal-reaction.ts';
import { powerAndEfficiency } from './power-and-efficiency.ts';
import { pickingTheEquation } from './picking-the-equation.ts';
import { readingMotionGraphs } from './reading-motion-graphs.ts';
import { stressStrainYoung } from './stress-strain-young.ts';
import { readingMaterialGraphs } from './reading-material-graphs.ts';
import { elasticStrainEnergy } from './elastic-strain-energy.ts';
import { splittingAVector } from './splitting-a-vector.ts';
import { turningForces } from './turning-forces.ts';
import { twoMotionsAtOnce } from './two-motions-at-once.ts';
import { upStopDown } from './up-stop-down.ts';
import { viscousDrag } from './viscous-drag.ts';
import { whichWayIsPositive } from './which-way-is-positive.ts';
import { whereTheEnergyGoes } from './where-the-energy-goes.ts';
import { workDoneLesson } from './work-done.ts';
import type { Lesson } from './types.ts';
import { keepUnitsIn } from './units.ts';
import { tagMistakes } from './mistakes.ts';

export const originalLessons: Record<string, Lesson> = {
  [whichWayIsPositive.id]: tagMistakes(keepUnitsIn(whichWayIsPositive)),
  [readingMotionGraphs.id]: tagMistakes(keepUnitsIn(readingMotionGraphs)),
  [pickingTheEquation.id]: tagMistakes(keepUnitsIn(pickingTheEquation)),
  [upStopDown.id]: tagMistakes(keepUnitsIn(upStopDown)),
  [splittingAVector.id]: tagMistakes(keepUnitsIn(splittingAVector)),
  [twoMotionsAtOnce.id]: tagMistakes(keepUnitsIn(twoMotionsAtOnce)),
  [drawingTheForces.id]: tagMistakes(keepUnitsIn(drawingTheForces)),
  [forceAndAcceleration.id]: tagMistakes(keepUnitsIn(forceAndAcceleration)),
  [normalReaction.id]: tagMistakes(keepUnitsIn(normalReaction)),
  [fallingThroughAir.id]: tagMistakes(keepUnitsIn(fallingThroughAir)),
  [momentumLesson.id]: tagMistakes(keepUnitsIn(momentumLesson)),
  [collisions.id]: tagMistakes(keepUnitsIn(collisions)),
  [turningForces.id]: tagMistakes(keepUnitsIn(turningForces)),
  [keepingBalance.id]: tagMistakes(keepUnitsIn(keepingBalance)),
  [workDoneLesson.id]: tagMistakes(keepUnitsIn(workDoneLesson)),
  [kineticAndPotentialEnergy.id]: tagMistakes(keepUnitsIn(kineticAndPotentialEnergy)),
  [whereTheEnergyGoes.id]: tagMistakes(keepUnitsIn(whereTheEnergyGoes)),
  [powerAndEfficiency.id]: tagMistakes(keepUnitsIn(powerAndEfficiency)),
  [densityAndUpthrust.id]: tagMistakes(keepUnitsIn(densityAndUpthrust)),
  [viscousDrag.id]: tagMistakes(keepUnitsIn(viscousDrag)),
  [hookesLaw.id]: tagMistakes(keepUnitsIn(hookesLaw)),
  [stressStrainYoung.id]: tagMistakes(keepUnitsIn(stressStrainYoung)),
  [readingMaterialGraphs.id]: tagMistakes(keepUnitsIn(readingMaterialGraphs)),
  [elasticStrainEnergy.id]: tagMistakes(keepUnitsIn(elasticStrainEnergy)),
};

// Saved runs retain their original content. Open links through lessonForRoute instead.
export const lessons: Record<string, Lesson> = {
  ...originalLessons,
  ...Object.fromEntries(motionLessons.map(l => [l.id, tagMistakes(keepUnitsIn(l))])),
};
