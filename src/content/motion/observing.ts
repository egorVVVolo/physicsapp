import { inspectionTrace, positionInterval } from '../../physics/position-time.ts';
import { examTangent } from '../../physics/position-tangent.ts';
import { westboundReader, turnOrCross } from './position-turnaround.ts';
import { choice, challenge, graph, lab, lesson, number } from './author.ts';

const sled = graph('s', 'Test sled', 0, 1, 6, 18, 2);
const [departure, firstPass, turn, secondPass, returnToBase] = inspectionTrace;
const outbound = positionInterval(departure, turn).velocity;
const inbound = positionInterval(turn, returnToBase).velocity;

export const positionGraph = {
  ...lesson('position-graph', 'Average velocity = Δx / Δt', 'The slope of a secant joining two points gives average velocity. The slope of a tangent at one point gives instantaneous velocity.', [
    lab('plot-positions', 'position', 'Track the carrier', 'Record where the carrier is as it moves.', 'Read the slope'),
    lab('read-slope', 'position', 'Read the slope', 'How far does the carrier move from 2 s to 4 s?', 'Look for a stop'),
    lab('turn', 'position', 'Find the stop', 'Tap the stretch where the carrier is at rest.', 'Try a tangent'),
    lab('match-tangent', 'slope', 'Read an instant', 'Match the curve’s direction at 2 s.', 'Continue'),
    {
      id: 'same-height-log', kind: 'spotError',
      prompt: 'A lift crosses the same floor twice. Check the technician’s notes against the trace.',
      lines: [
        { id: 'reading', text: `At ${firstPass.time} s and ${secondPass.time} s the lift is at ${firstPass.position} m.`,
          hint: 'Follow the two times up to the trace. Both dots are level.' },
        { id: 'velocity', text: 'It has the same velocity at both times.', wrong: true, mistake: 'K-SLOPE-HEIGHT',
          fix: `+${outbound} m/s first, −${Math.abs(inbound)} m/s later.` },
        { id: 'return', text: `At ${returnToBase.time} s it is back at its starting position.`,
          hint: 'Compare the heights of the first and last points. They match.' },
      ],
      why: 'Height tells you position. At 2 s the trace rises 2 m in 2 s. At 5 s it falls 2 m in 1 s. The lift moves faster on the way down.',
    },
    westboundReader,
  ], [
    choice('stop-at-seven', 'A position trace is flat at 7 m from 1 s to 3 s. Describe the motion.',
      'It stays at 7 m, with zero velocity.', [
        ['It moves at a steady 7 m/s.', 'The height tells you its position. What does the slope tell you?', 'K-SLOPE-HEIGHT'],
        ['It moves 7 m in 2 s.', 'The start and finish are at the same position.', 'K-POINT-INTERVAL'],
      ], 'Its position stays at 7 m throughout the interval. The slope and the velocity are both zero.'),
    {
      ...number('sled-tangent', 'Determine the velocity of the sled at 4 s. Show your graphical method.',
        examTangent.slope, 'm/s', 'A tangent at 4 s passes through (2 s, 0 m) and (6 s, 16 m). Its slope is +4 m/s.',
        'Use two well-separated points on the tangent.', 0.5),
      fig: { ...sled, tangent: { line: 'A', at: 4 } },
    },
    turnOrCross,
  ], { ...sled, tangent: { line: 'A', at: 4 } }),
  chapters: [],
  minutes: 11,
  progressRevision: 3,
  // The last ungraded optional challenge was the old exam boundary. A live run there takes
  // the new graph pick, then returns to the same challenge. A finished run stays finished.
  resumeFrom: { revision: 2, indices: [0, 1, 2, 3, 4, 6, 7, 8, 9, 11] },
  olderResumes: [{ revision: 1, indices: [0, 1, 2, 3, 6, 7, 8, 9, 11] }],
  challenge: challenge(
    'When do the two carriers pass side by side?',
    'Work out where each carrier will be at 6 s.',
    'A ends at +6 m and B ends at 0 m. The traces cross at 4 s, at position +2 m.',
  ),
};
