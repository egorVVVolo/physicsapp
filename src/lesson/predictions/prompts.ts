import { predictionFamily } from './selection.ts';
import type { PredictScreen } from '../../content/types.ts';

// Used only with the matching compact experiment. Numbers removed here are
// shown beside the actual apparatus, not on another page or in the answer.
const questions: Readonly<Record<string, string>> = {
  'free-body': 'How does the floor’s upward push compare with the crate’s weight?',
  'f-ma': 'Friction stays at 100\u00a0N. A 150\u00a0N pull doubles. What happens to acceleration?',
  'normal-reaction': 'The lift starts upward. What happens to the scale reading?',
  'terminal-velocity': 'Same shape, 4× the weight. How does the steady speed change?',
  'momentum': 'Which change in momentum has the larger magnitude?',
  'moments': 'Which 40\u00a0N pull gives the bigger turning effect?',
  'balance': 'Cut where it balances. Which piece weighs more?',
  'work': 'At steady speed, whose hand transfers more energy to a case?',
  'ke-gpe': 'Which burst needs more motor work? Ignore resistance and wheel rotation.',
  'power': 'Drag grows as v². Double the steady speed. How does power against drag change?',
  'viscosity': 'Stokes’ law: the larger ball’s terminal speed?',
  'hooke': 'Cut the spring in half. How far does one half stretch at 3.0\u00a0N?',
  'young': 'Same steel and pull, both linear. How does B’s stretch compare with A’s?',
  'material-graphs': 'What strain remains when the load comes off?',
  'strain-energy': 'Double the compression. How does the stored energy change?',
};

export function predictionPrompt(lessonId: string, screen: PredictScreen): string {
  if (!predictionFamily(lessonId, screen) || !Object.hasOwn(questions, lessonId)) return screen.prompt;
  return questions[lessonId];
}

// A wrapped follow-up steals a line from the five choices on short phones.
// The experiment starts by testing the original pull, not its doubled value.
export function predictionAction(lessonId: string, screen: PredictScreen): string {
  const fig = screen.fig;
  if (lessonId === 'f-ma' && screen.id === 'hook' && fig?.kind === 'crate' && fig.force === 300) {
    return 'Test 150\u00a0N';
  }
  return screen.after;
}
