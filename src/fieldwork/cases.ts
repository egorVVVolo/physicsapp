// Each case connects one manipulable measurement to a real Motion lesson and a different inverse task.
// Nothing here reads a clock, saved learner work or grades. Feedback is available without a coach.
import { rate, travelTime } from '../physics/motion-lab.ts';

export const CASE_IDS = ['two-clocks', 'turning-point'] as const;
export type CaseId = typeof CASE_IDS[number];
export type Setting = 0 | 1;
export type FieldChoice = Readonly<{
  label: string;
  right: boolean;
  /** A specific response after this option is submitted, not a pre-answer label. */
  hint: string;
}>;
export type FieldQuestion = Readonly<{
  prompt: string;
  choices: readonly [FieldChoice, FieldChoice, FieldChoice];
  why: string;
}>;
export type FieldCase = Readonly<{
  id: CaseId;
  title: string;
  hook: string;
  lessonId: 'average-speed' | 'distance-direction';
  lessonTitle: string;
  lessonBridge: string;
  prediction: FieldQuestion;
  instrument: Readonly<{ prompt: string; control: string; settings: readonly [string, string]; guide: string }>;
  transfer: FieldQuestion;
  coach: FieldQuestion;
}>;
type Metric = Readonly<{label: string; value: string}>;
export type FieldReading = Readonly<{
  metrics: readonly [Metric, Metric, Metric];
  description: string;
  /** Gate or turning point in metres from the start; east is positive for the survey route. */
  mark: number;
  /** Clock: durations of move, pause, move in seconds. Route: signed outward and return legs in metres. */
  segments: readonly number[];
}>;

const yes = (label: string, hint: string): FieldChoice => ({ label, right: true, hint });
const no = (label: string, hint: string): FieldChoice => ({ label, right: false, hint });

export const CASEBOOK: Readonly<Record<CaseId, FieldCase>> = {
  'two-clocks': {
    id: 'two-clocks', title: 'The missing four seconds',
    hook: 'One cart, two clocks. Where does a stop show up?',
    lessonId: 'average-speed', lessonTitle: 'Average speed',
    lessonBridge: 'Both clocks saw the same journey. In Average speed, decide which time belongs in the calculation.',
    prediction: {
      prompt: 'A cart covers 24 m at 3 m/s while moving. Add a 4 s stop halfway. Which clock records more time than on the nonstop run?',
      choices: [
        yes('Whole-trip clock only', 'The trip clock keeps counting while the cart is stopped.'),
        no('Moving-time clock only', 'The cart still covers the same distance at the same moving speed.'),
        no('Both clocks', 'Only one clock runs while the cart is still.'),
      ],
      why: 'The cart moves for 8 s either way. Only elapsed time includes the stop.',
    },
    instrument: {
      prompt: 'Give the cart a stop.', control: 'Time at the gate', settings: ['0 s','4 s'],
      guide: 'Switch the wait. Watch which clock gains time.',
    },
    transfer: {
      prompt: 'A museum rover has 20 s to cover 60 m. It moves at 4 m/s whenever its wheels turn. How long can it pause and still arrive on time?',
      choices: [
        no('15 s', 'That is the time the wheels must turn. How much of the 20 s is left?'),
        yes('5 s', 'Exactly: the rover needs 15 s to move, leaving 5 s to wait.'),
        no('20 s', 'That uses the entire deadline for the stop and leaves no time for travel.'),
      ],
      why: '60 m ÷ 4 m/s = 15 s of motion. At the limit, 20 s − 15 s = 5 s of waiting. Any longer makes the rover late.',
    },
    coach: {
      prompt: 'A lift travels 36 m in 16 s, including a stop. Its moving speed is 3 m/s. Which line first goes wrong?',
      choices: [
        no('Moving time = 36 ÷ 3 = 12 s', 'This correctly uses the speed while the lift is moving.'),
        no('Stop = 16 − 12 = 4 s', 'This correctly subtracts the moving time from the whole trip.'),
        yes('Trip average = 36 ÷ 12 = 3 m/s', 'Line 3 drops the stop. Use the full 16 s: 36 ÷ 16 = 2.25 m/s.'),
      ],
      why: 'The 12 s timer measures motion only. The trip lasts 16 s, so its average speed is 2.25 m/s.',
    },
  },
  'turning-point': {
    id: 'turning-point', title: 'Same finish, longer route',
    hook: 'Move a turning point without moving the finish.',
    lessonId: 'distance-direction', lessonTitle: 'Distance, displacement and direction',
    lessonBridge: 'Your route changed, but your finish did not. In the lesson, compare what a path and an arrow measure.',
    prediction: {
      prompt: 'A cart starts at 0, rolls east, then turns back to finish 2 m east of its start. Move the turn from 8 m to 12 m east. Which reading changes?',
      choices: [
        no('Displacement only', 'The start and finish are fixed. Trace both legs rather than just the arrow between them.'),
        no('Both readings', 'The extra detour changes the path. Does it move either endpoint?'),
        yes('Distance only', 'The extra stretch is travelled twice. The finish is still 2 m east of the start.'),
      ],
      why: 'Distance counts both legs. Displacement points from the same start to the same finish in both runs.',
    },
    instrument: {
      prompt: 'Move the turn.', control: 'Turn east of the start', settings: ['8 m east','12 m east'],
      guide: 'Compare the path with the arrow from start to finish.',
    },
    transfer: {
      prompt: 'A survey cart travels 30 m and finishes 10 m west of its start. It went east first and turned just once. Where, relative to its start, did it turn?',
      choices: [
        no('20 m east', 'From there, reaching 10 m west takes another 30 m. That route is too long.'),
        no('10 m west', 'That is the finish. The cart was travelling east before it turned.'),
        yes('10 m east', 'It goes 10 m east, then 20 m west: 30 m travelled and a finish 10 m west.'),
      ],
      why: 'Set east positive. The return leg is 10 m longer than the outward leg. Remove that extra 10 m from 30 m and halve the rest: the cart turned 10 m east.',
    },
    coach: {
      prompt: 'A walker goes 6 m east, then 2 m west. Which line first goes wrong?',
      choices: [
        no('East is positive: outward leg = +6 m', 'This correctly gives an eastward leg a positive sign.'),
        yes('Return leg = +2 m', 'Line 2 flips the return direction. With east positive, 2 m west is −2 m.'),
        no('Displacement = 6 + 2 = +8 m', 'The final answer is wrong, but it copies an earlier sign. Look at the return leg.'),
      ],
      why: 'Use the final position, not the odometer. The walker finishes 4 m east of the start.',
    },
  },
};

export function readInstrument(id: CaseId, setting: Setting): FieldReading {
  if (id === 'two-clocks') {
    const length = 24, speed = 3, mark = length / 2, pause = setting === 0 ? 0 : 4;
    const leg = travelTime(mark, speed), moving = 2 * leg, elapsed = moving + pause;
    const mean = rate(length, elapsed);
    return {
      mark, segments: [leg, pause, leg],
      metrics: [{ label: 'Whole trip', value: elapsed+' s' }, { label: 'Moving time', value: moving+' s' }, { label: 'Trip average', value: mean+' m/s' }],
      description: pause ? 'The moving clock stops at the gate. The trip clock counts 4 s more.' : 'Without a wait, both clocks stop together at the finish.',
    };
  }
  const mark = setting === 0 ? 8 : 12, finish = 2, returnLeg = finish - mark;
  const distance = mark + Math.abs(returnLeg);
  return {
    mark, segments: [mark, returnLeg],
    metrics: [{ label: 'Return leg', value: Math.abs(returnLeg)+' m west' }, { label: 'Distance', value: distance+' m' }, { label: 'Displacement', value: finish+' m east' }],
    description: 'From zero, the cart travels '+mark+' m east and '+Math.abs(returnLeg)+' m west. It finishes at +2 m.',
  };
}
