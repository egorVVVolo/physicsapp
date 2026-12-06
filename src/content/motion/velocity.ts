import { puckFinish, puckRun, signedPuckRun } from '../../physics/velocity-puck.ts';
import type { GraphFig, Lesson } from '../types.ts';
import { challenge, lab, lesson } from './author.ts';
import { velocityAssessment } from './velocity-assessment.ts';

const recap: GraphFig = {
  kind: 'graph',
  colors: 'motion-lab',
  y: 'v',
  header: 'Air track',
  lines: [{ id: 'A', trip: puckRun.trip }],
  tMax: puckFinish,
  tTick: 2,
  yMin: -2,
  yMax: 4,
  yTick: 2,
};

export const velocityGraph: Lesson = {
  ...lesson('velocity-graph', 'Δx = signed area', 'Height gives velocity, slope gives acceleration, and signed area gives displacement.', [
    lab('air-track', 'velocityGlide', 'One second of motion', 'The puck glides right at 2 m/s. See where it gets in one second.', 'Look at the slope'),
    lab('brake-slope', 'velocitySlope', 'Moving right, slowing down', 'Pick the interval where it moves right and slows down.', 'Compare both directions'),
    lab('turn', 'velocityJourney', 'Where will it stop?', 'It spends four seconds going each way. Where will it finish relative to the start?', 'Try the exam practice'),
  ], velocityAssessment, recap),
  progressRevision: 5,
  chapters: [],
  minutes: 9,
  recap: { fig: recap, text: `The puck goes ${signedPuckRun.outward} m right and ${Math.abs(signedPuckRun.backward)} m back. It finishes ${signedPuckRun.displacement} m from the start.` },
  youCanNow: ['Read direction and acceleration from a velocity graph.', 'Separate displacement and distance using the areas.'],
  challenge: challenge(
    'The velocity trace bends. Which set of strips gives a closer estimate of the displacement?',
    'Compare the gaps between the sloping tops and the curve.',
    'Narrower strips follow the curve more closely. The part below zero is larger, so the final displacement is negative.',
  ),
};
