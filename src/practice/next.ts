// The memory model fed with the whole course: the state of every specification point and what nextStep needs.
import { SPEC } from '../content/spec.ts';
import type { Run } from '../session/logic.ts';
import { nextLessonId, readyRefs } from '../session/progress.ts';
import { bankOf } from './bank.ts';
import { topicState, type Memory, type NextInput, type TopicState } from './memory.ts';

type Learner = { mem: Memory; finished: Set<string>; started: Set<string>; lastRuns: Record<string, Run | undefined> };

/** The lessons that teach a specification point. */
const lessonsOfPoint = (n: number) => readyRefs.filter((x) => x.r.spec.includes(n)).map((x) => x.r.id);

/** The state of one point: from the cards of every question of every lesson that teaches it. */
export function pointState(n: number, x: Omit<Learner, 'lastRuns'>, today: string): TopicState {
  const ids = lessonsOfPoint(n);
  if (ids.length === 0) return 'not-started';
  const keys = bankOf(ids).map((it) => it.key);
  return topicState(x.mem, keys, ids.some((id) => x.finished.has(id) || x.started.has(id)), today);
}

/** Everything nextStep needs. The lesson in progress is the earliest started one in course order; the last lesson the latest finished run. */
export function nextInputOf(x: Learner, today: string): NextInput {
  const done = readyRefs.filter((r) => x.finished.has(r.r.id)).map((r) => r.r.id);
  const last = done.map((id) => [id, x.lastRuns[id]?.at ?? 0] as const).sort((a, b) => b[1] - a[1])[0];
  return {
    mem: x.mem,
    bank: bankOf(done),
    topics: SPEC.map((p) => ({ name: p.name, state: pointState(p.n, x, today) })),
    inProgress: readyRefs.find((r) => x.started.has(r.r.id) && !x.finished.has(r.r.id))?.r.id,
    nextLesson: nextLessonId(x.finished),
    lastLesson: last && last[1] > 0 ? last[0] : undefined,
  };
}
