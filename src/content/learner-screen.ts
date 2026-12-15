import { levelIdOf } from './course.ts';
import { energyDisplay } from './energy-display.ts';
import { fluidsDisplay } from './fluids-display.ts';
import { forcesDisplay } from './forces-display.ts';
import { materialsDisplay } from './materials-display.ts';
import { momentumDisplay } from './momentum-display.ts';
import { predictionDisplay } from './prediction-display.ts';
import type { Screen } from './types.ts';

const views = new WeakMap<Screen, { lessonId: string; screen: Screen }>();

/**
 * Learner-facing copy and diagrams only. Project before Practice adds its
 * daily salt. Keep raw screens for grading, saved drafts and bank tags; reuse
 * each visible object so a render doesn't restart a measurement or animation.
 */
export function learnerScreen<T extends Screen>(lessonId: string, raw: T): T {
  const prior = views.get(raw);
  if (prior?.lessonId === lessonId) return prior.screen as T;
  let screen: T;
  switch (levelIdOf(lessonId)) {
    case 'forces': screen = forcesDisplay(lessonId, raw); break;
    case 'momentum-moments': screen = momentumDisplay(lessonId, raw); break;
    case 'energy': screen = energyDisplay(lessonId, raw); break;
    case 'fluids': screen = fluidsDisplay(lessonId, raw); break;
    case 'materials': screen = materialsDisplay(lessonId, raw); break;
    default: return raw;
  }
  if (screen.kind === 'predict') screen = predictionDisplay(lessonId, screen) as T;
  views.set(raw, { lessonId, screen });
  return screen;
}
