import { course } from '../../content/course.ts';
import type { Fig, Lesson } from '../../content/types.ts';
import { chapterOf, coverButtonLabel } from '../../session/logic.ts';
import { continueInfo } from '../../session/progress.ts';

// One question, just before the experiment. Keep the outcome for the lesson.
// The drawing and its spoken description follow the actual first apparatus,
// not the order of the course or a second set of lesson identifiers.
const plates = {
  inclinedRope: [
    'How can the crate keep moving if the forces balance?',
    'A crate slides along the floor. The rope attached to it slopes up to the right.',
  ],
  crate: [
    'What’s the resultant force on this crate?',
    'A rope pulls a crate with 150 newtons to the right. Friction acts with 100 newtons to the left along the floor.',
  ],
  lift: [
    'Why does the scale reading change when the lift starts?',
    'A bathroom scale inside a lift. An arrow on the lift display points upwards.',
  ],
  fall: [
    'Why does a falling paper case stop speeding up?',
    'A fluted paper cake case falls open end up through still air.',
  ],
  wall: [
    'Which changes momentum more: stopping or bouncing back?',
    'Two identical trolleys approach a wall at the same speed. A has a spring buffer. B has putty.',
  ],
  collide: [
    'Can two moving trolleys come to a dead stop when they stick together?',
    'Two trolleys approach each other. The lighter one on the left moves faster.',
  ],
  spanner: [
    'Where would you pull to loosen a stuck wheel nut?',
    'A spanner fits around a nut. One pull slopes back along the handle and another is at right angles to it.',
  ],
  broom: [
    'Cut the broom at its balance point. Which piece weighs more?',
    'A broom balances on a single support. Most of the handle is on the left, the brush on the right.',
  ],
  platform: [
    'Both cases travel 30 m. Who does more work on their case?',
    'One suitcase is carried at a constant height. The other is pulled on wheels along the same level platform.',
  ],
  kinetic: [
    'If the car doubles its speed, how does its kinetic energy change?',
    'An electric car moves to the right on a level road.',
  ],
  cliff: [
    'Same launch speed, no drag. Which hits the sea at the greatest speed?',
    'Three stones leave the same cliff at the same speed. One starts upwards, one horizontally and one downwards.',
  ],
  ride: [
    'Why does a cyclist still need power at a steady speed?',
    'A bicycle travels to the right on a flat road, against air resistance.',
  ],
  tank: [
    'What happens to the water level if the steel falls overboard?',
    'A steel block rests in a small boat floating in a tank of water.',
  ],
  tube: [
    'How does the size of a steel ball affect how fast it sinks?',
    'Two steel balls in separate tubes of glycerol. One ball has twice the diameter of the other.',
  ],
  spring: [
    'Double the load. Does the whole spring double in length?',
    'Two views of one spring: unloaded on the left, stretched by a hanging mass on the right.',
  ],
  wire: [
    'Twice as long and twice as thick. Which wire stretches more?',
    'Two wires of the same steel carry equal loads. The longer wire has twice the diameter of the shorter one.',
  ],
  material: [
    'When you take the load off, will the wire return to its original length?',
    'A stress against strain graph rises steeply, then less steeply. The unloading path has yet to be drawn.',
  ],
  launcher: [
    'How fast will the ball move when the spring is released?',
    'A push of 12 newtons holds a ball against a compressed spring. The spring is anchored to a wall on the left.',
  ],
} as const;

export type CoverScene = keyof typeof plates;

export function openingScene(fig?: Fig): CoverScene | null {
  const kind = fig?.kind === 'crate' && fig.angle ? 'inclinedRope' : fig?.kind;
  return kind && Object.hasOwn(plates, kind) ? kind as CoverScene : null;
}

export function coverFor(lesson: Lesson, index: number) {
  const section = course.levels.find(l => l.lessons.some(r => r.id === lesson.id));
  const first = lesson.story[0];
  const scene = openingScene(first?.kind === 'intro' ? first.fig : undefined);
  const [question, alt] = scene ? plates[scene] : [
    section?.lessons.find(r => r.id === lesson.id)?.about ?? lesson.youCanNow[0],
    lesson.title,
  ];
  const info = continueInfo(lesson, { index, finished: false });
  const chapter = info.started ? chapterOf(lesson, index) : null;
  return {
    scene, alt, section: section?.title, action: coverButtonLabel(lesson, index),
    time: 'About ' + info.minutesLeft + (info.started ? ' min left' : ' min'),
    checkpoint: chapter !== null ? lesson.chapters[chapter]?.title : undefined,
    caption: info.started ? 'Step ' + info.step + ' of ' + info.steps : question,
  };
}
