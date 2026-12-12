import { course } from './course.ts';
import { lessons } from './lessons.ts';
import type { MotionId } from './motion/outline.ts';
import type { Lesson } from './types.ts';

// An old saved URL is an invitation to play today's lesson, not permission to
// transplant marks or a draft between editions. Historical lookups keep their IDs.
const oldMotion = new Map<string, MotionId>([
  ['vectors-signs', 'distance-direction'],
  ['motion-graphs', 'velocity-graph'],
  ['suvat', 'constant-acceleration'],
  ['up-stop-down', 'measuring-g'],
  ['resolving', 'adding-vectors'],
  ['projectiles', 'one-clock'],
]);
const ready = new Set(course.levels.flatMap(level => level.lessons.filter(row => row.ready).map(row => row.id)));

export function lessonForRoute(id: unknown): Lesson | undefined {
  if (typeof id !== 'string') return undefined;
  const current = oldMotion.get(id) ?? id;
  return ready.has(current) ? lessons[current] : undefined;
}

// A learner who already chose Start / Continue / Replay should not have to
// choose it twice. Keep the overview for people opening a shared link.
const launchers = ['home', 'learn', 'lesson', 'me', 'notebook'] as const;
type Launcher = typeof launchers[number];
export function opensPlayer(lesson: Lesson, from: unknown) {
  return lesson.edition === 'motion' || launchers.some(origin => origin === from);
}

export function lessonStartHref(id: string, from: Launcher) {
  const lesson = lessonForRoute(id);
  return lesson?.edition === 'motion'
    ? `/lesson/${lesson.id}` as const
    : { pathname: '/lesson/[id]', params: { id, from } } as const;
}
