import { tripDisplacement } from '../../physics/kinematics.ts';
import { auditTrip, puckFinish, puckRun, signedPuckRun } from '../../physics/velocity-puck.ts';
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

const auditFigure: GraphFig = { ...recap, header: '', lines: [{ id: '', trip: auditTrip }], yMin: -4 };
const forward = tripDisplacement(0, 4, auditTrip);
const backward = tripDisplacement(4, 8, auditTrip);

export const velocityGraph: Lesson = {
  ...lesson('velocity-graph', 'Δx = signed area', 'Height gives velocity, slope gives acceleration, and signed area gives displacement.', [
    lab('air-track', 'velocityGlide', 'One second of motion', 'The puck glides right at 2 m/s. See where it gets in one second.', 'Read the graph'),
    lab('brake-slope', 'velocitySlope', 'Read the graph', '', 'Build a trace'),
    lab('sketch-velocity', 'velocitySketch', 'Build the trace', 'A shuttle starts at −2 m/s. Its acceleration is +1 m/s² for 4 s. It then keeps its velocity until 6 s.', 'Compare both directions'),
    lab('turn', 'velocityJourney', 'Where will it stop?', 'It spends four seconds going each way. Where will it finish relative to the start?', 'Check the reasoning'),
    {
      id: 'area-reasoning', kind: 'spotError',
      prompt: 'East is positive. Find the error in this reading of the trace.',
      fig: auditFigure,
      lines: [
        { id: 'turns', text: 'It reverses at 4 s.', hint: 'At 4 s the trace crosses zero and changes sign.' },
        { id: 'back', text: `The return contributes −${Math.abs(backward)} m.`, hint: 'The negative triangle is 4 s wide and 3 m/s high.' },
        { id: 'mix', text: 'Its higher peak return speed means it finishes west of the start.', wrong: true,
          fix: 'It finishes where it started.', mistake: 'K-AREA-SIGN' },
      ],
      why: `The first rectangle and triangle together give +${forward} m. The return gives −${Math.abs(backward)} m. The two areas cancel.`,
    },
  ], velocityAssessment, recap),
  progressRevision: 6,
  resumeFrom: { revision: 5, indices: [0, 1, 3, 5, 6, 7, 8, 9, 10] },
  chapters: [],
  minutes: 8,
  recap: { fig: recap, text: `The puck goes ${signedPuckRun.outward} m right and ${Math.abs(signedPuckRun.backward)} m back. It finishes ${signedPuckRun.displacement} m from the start.` },
  youCanNow: ['Read direction and acceleration from a velocity graph.', 'Separate displacement and distance using the areas.'],
  challenge: challenge(
    'The velocity trace bends. Which set of strips gives a closer estimate of the displacement?',
    'Compare the gaps between the sloping tops and the curve.',
    'Above zero, the strips miss some positive area. Below zero, they count too much negative area. Both errors make the displacement estimate too negative.',
  ),
};
