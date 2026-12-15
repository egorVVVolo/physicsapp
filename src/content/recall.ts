import type { Lesson } from './types.ts';
import { motionRecall } from './recall/motion.ts';
import { postMotionRecall } from './recall/post-motion.ts';

export type LessonRecall = { lead: string; evidence: string };

/** A remembered observation, not an inference about what the learner mastered. */
export function lessonRecall(lesson: Lesson): LessonRecall {
  return motionRecall[lesson.id] ?? postMotionRecall[lesson.id] ??
    { lead: lesson.title, evidence: lesson.recap.text };
}
