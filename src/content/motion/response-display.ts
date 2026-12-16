import type { ResponseScreen } from '../types.ts';
import { keepUnitsIn } from '../units.ts';
import { stationTrains } from '../../physics/motion-evidence.ts';
import { trainPass } from '../../physics/relative-motion.ts';

export type MotionResponseProjection = ResponseScreen & { workedExperiment?: 'overtake' };

// These additions are presentation only. Practice fingerprints every raw
// question, including its hint and feedback, when it saves a checked queue.
type Copy = Partial<Pick<ResponseScreen, 'prompt' | 'why' | 'hint' | 'feedback' | 'missCues'>>;
const { ahead, camera } = stationTrains;
// Let the two factors wrap independently, but never split a value from its function.
const thirtyDegrees = 'sin 30°=0.5  cos 30°≈0.866';
const copy = keepUnitsIn<Record<string, Copy>>({
  'another-seat/camera-speed': {
    prompt: 'Find the faster train’s velocity from the camera train. East is positive.',
    hint: 'Compare the two train fronts at 0 s and 1 s.',
    missCues: [
      { value: ahead, cue: 'That is the station view. The camera moves too.' },
      { value: camera + ahead, cue: 'Both go east. Does the gap grow by the sum or the difference?' },
      { value: camera - ahead, cue: 'That puts the faster train behind. Which nose leads at 1 s?' },
    ],
  },
  'constant-acceleration/base': {
    hint: 'Split the area under the velocity graph into a rectangle and a triangle.',
    feedback: 'The rectangle gives 8 m. The triangle adds another 24 m.',
    missCues: [
      { value: 24, cue: 'That covers the acceleration alone. What does the initial speed contribute?' },
      { value: 8, cue: 'That covers the starting speed alone. Which area does the acceleration add?' },
      { value: 14, cue: 'That matches the final velocity in m/s. Which part of the graph gives metres?' },
      { value: 56, cue: 'Was the cart moving at its final speed the whole time?' },
    ],
  },
  'adding-vectors/north-ref': {
    prompt: 'How far east, in km?\n' + thirtyDegrees,
    why: 'The angle starts at north. The eastward component is opposite it, so 18 sin 30° = 18 × 0.5 = 9 km.',
  },
  'motion-workout/beacon': {
    prompt: 'Find the east–west component (m). East is positive.\n' + thirtyDegrees,
  },
  'motion-workout/drop-data': {
    prompt: 'A ball falls from rest. Readings (t², h):\n(0.05 s², 0.246 m)\n(0.25 s², 1.226 m)\nEstimate g in m/s² from the gradient.',
  },
  'motion-workout/inspection': {
    why: 'The two legs cover 600 m. The clock runs for 80 + 40 + 30 = 150 s, so 600 ÷ 150 = 4 m/s.',
    hint: 'How far did the inspector travel? How long did the whole inspection take?',
    feedback: 'The clock keeps running for all 40 s of the stop.',
    missCues: [
      { value: 5, cue: 'The two legs take different times. Can you average their speeds directly?' },
      { value: 5.45, cue: 'That fits 110 s of motion. Should the clock pause during the wait?' },
      { value: 6, cue: 'That matches the first leg. Include the second leg and the wait too.' },
    ],
  },
  'motion-workout/sled': {
    feedback: 'No time needed: twice the distance times the acceleration gives the change in speed squared.',
  },
});

export function motionResponseDisplay(lessonId: string, raw: ResponseScreen): MotionResponseProjection {
  const authoredId = raw.id.split('|', 1)[0];
  if (lessonId === 'another-seat' && authoredId === 'overtake' && 'unit' in raw.answer &&
      raw.answer.unit === 's' && raw.answer.value === trainPass.duration) {
    return { ...raw, workedExperiment: 'overtake' };
  }
  if (lessonId === 'constant-acceleration' && authoredId === 'assume' && 'criterion' in raw.answer) {
    // The sample trace is an observation, not a second answer or a bank change.
    return { ...raw, prompt: 'Why can assuming constant acceleration give the wrong displacement here?',
      evidence: 'curved-brake-evidence' };
  }
  const update = copy[lessonId + '/' + authoredId];
  return update ? { ...raw, ...update } : raw;
}
