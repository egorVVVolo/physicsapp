import { examTangent } from '../../physics/position-tangent.ts';
import { choice, challenge, graph, lab, lesson, number } from './author.ts';

const sled = graph('s', 'Test sled', 0, 1, 6, 18, 2);

export const positionGraph = {
  ...lesson('position-graph', 'v = Δx / Δt', 'The slope of a position graph gives velocity. A tangent measures it at one instant.', [
    lab('plot-positions', 'position', 'Track the carrier', 'Record where the carrier is as it moves.', 'Read the slope'),
    lab('read-slope', 'position', 'Read the slope', 'How far does the carrier move from 2 s to 4 s?', 'Look for a stop'),
    lab('turn', 'position', 'Find the stop', 'Tap the stretch where the carrier is at rest.', 'Try a tangent'),
    lab('match-tangent', 'slope', 'Read an instant', 'Match the curve’s direction at 2 s.', 'Continue'),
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
  ], { ...sled, tangent: { line: 'A', at: 4 } }),
  chapters: [],
  progressRevision: 1,
  challenge: challenge(
    'When do the two carriers pass side by side?',
    'Work out where each carrier will be at 6 s.',
    'A ends at +6 m and B ends at 0 m. The traces cross at 4 s, at position +2 m.',
  ),
};
