import type { GraphFig, Lesson } from '../types.ts';
import { reversalDemo, reversalDemoEnd, turnInsidePhase } from '../../physics/acceleration-graph.ts';
import { signed } from '../../physics/format.ts';
import { tripDuration, tripVelocity, type Trip } from '../../physics/kinematics.ts';
import { choice, lab, number } from './author.ts';

export const accelerationPilotId = 'acceleration-graph-pilot';

function accelerationGraph(trip: Trip): GraphFig {
  return {
    kind: 'graph', colors: 'motion-lab', header: '', y: 'a',
    lines: [{ id: '', trip }], tMax: tripDuration(trip), tTick: 1, yMin: -3, yMax: 3, yTick: 1,
  };
}

const coast: Trip = { u: -3, phases: [{ dt: 2, a: 2 }, { dt: 3, a: 0 }] };
const coastVelocity = tripVelocity(tripDuration(coast), coast);
const survey: Trip = { u: 1, phases: [{ dt: 2, a: 2 }, { dt: 2, a: 0 }, { dt: 3, a: -2 }] };
const turn = turnInsidePhase(survey)!;
const shuttle: Trip = { u: 2, phases: [{ dt: 3, a: -2 }, { dt: 2, a: 1 }] };
const shuttleEnd = tripVelocity(tripDuration(shuttle), shuttle);

// Outside the course registry while collecting pilot feedback. Uses the same skill-check engine;
// only its namespaced, local resume data is stored. It never writes to the course grade or review queue.
export const accelerationGraphPilot: Lesson = {
  id: accelerationPilotId, title: 'From acceleration to motion', edition: 'motion', minutes: 8,
  spec: [2, 3], chapters: [], cast: [],
  card: { formula: 'v = u + Δv', idea: 'Signed area under an acceleration–time graph is change in velocity.' },
  recap: { fig: accelerationGraph(reversalDemo), text: 'Start with the initial velocity. Add the signed area to find velocity at the chosen time.' },
  youCanNow: ['Read a change in velocity from the signed area.', 'Find where velocity changes sign.'],
  story: [
    lab('same-clock', 'accelerationGraph', 'Does it turn yet?',
      'East is positive. The cart starts at +4 m/s, with acceleration −2 m/s². Which way is it moving one second later?',
      'Try a new graph'),
    {
      ...choice('coast', 'A camera trolley starts at −3 m/s. East is positive. What does it do from 2 s to 5 s?',
        `It moves east at a steady ${coastVelocity} m/s.`, [
          ['It stays still.', 'Zero acceleration means its velocity stops changing. It does not say the velocity is zero.', 'K-ACC-DIR'],
          ['It moves east at a steady 4 m/s.', 'The first area gives a change of +4 m/s. Add that change to the starting velocity.', 'K-AREA-IS-CHANGE'],
          ['It moves west at a steady 3 m/s.', 'From 0 s to 2 s, the positive area changes the initial velocity.', 'K-AREA-IS-CHANGE'],
        ], 'The first rectangle has area +2 × 2 = +4 m/s. Start at −3 m/s and add the change: +1 m/s. The area from 2 s to 5 s is zero, so it keeps moving east at 1 m/s.'),
      fig: accelerationGraph(coast),
    },
  ],
  skillCheck: [
    {
      ...number('turn-time', 'A survey rover starts at +1 m/s. Its acceleration is shown. Sketch v against t on paper, then determine when it reverses. Only your time in seconds is marked.',
        turn, 's', 'The rover reaches +5 m/s at 2 s and stays there until 4 s. The last part of the v–t trace falls by 2 m/s each second. It needs 2.5 s to get from +5 m/s to zero, then v goes negative. The rover reverses at 4 + 2.5 = 6.5 s.',
        'Reconstruct the velocity at the start of the negative acceleration interval. A reversal requires velocity to change sign.'),
      fig: accelerationGraph(survey),
    },
    {
      ...number('final-velocity', 'A shuttle starts at +2 m/s. East is positive. Determine its signed velocity at 5 s, in m/s.', shuttleEnd, 'm/s',
        `The signed areas are (−2 × 3) and (+1 × 2), giving a total change of −4 m/s. The initial velocity was +2 m/s, so it ends at ${signed(shuttleEnd, 0)} m/s. It is still going west, even though its acceleration in the last interval was east.`,
        'Find the signed change over both intervals, then include the initial velocity.'),
      fig: accelerationGraph(shuttle),
    },
  ],
  challenge: {
    id: 'position-sketch', kind: 'challenge',
    prompt: 'The cart in the first experiment starts at the 0 m mark. It is 3 m east of that mark at both 1 s and 3 s. Sketch position against time from 0 s to 3 s. What is the shape at 2 s?',
    hint: 'Think about how the slope of a position graph depends on the current velocity.',
    solution: `The position trace bends down. Its slope is positive, flattens to zero at the ${turnInsidePhase(reversalDemo)} s turning point, then becomes negative. The cart reaches 4 m at that instant. Its acceleration is not zero there.`,
  },
};
