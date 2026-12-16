import { course } from '../content/course.ts';
import { readyRefs } from '../session/progress.ts';
import { coursePreview } from './coursePreview.ts';
import { mapLessons } from './states.ts';

/** A topic is a section of WPH11, not a second Pearson unit. Use the drum's actual
 * gate: an older learner can still visit a started lesson past a locked section. */
export function courseTopics(finished: Set<string>, started: Set<string>) {
  const { done, total } = coursePreview(finished);
  const { list, unlockBy } = mapLessons(course.levels, { finished, started, gold: () => false });
  const rows = course.levels.flatMap(({ id, title }) => {
    const refs = readyRefs.filter(x => x.levelId === id);
    if (!refs.length) return [];
    const count = refs.filter(({ r }) => finished.has(r.id)).length;
    const available = list.filter(lesson => lesson.levelId === id && lesson.state !== 'locked').length;
    const locked = available === 0;
    const status = locked ? 'Locked' : count ? completion(count, refs.length)
      : available < refs.length ? `${available} of ${refs.length} available` : lessonCount(refs.length);
    return [{ id, title, status, done: count, total: refs.length, unlockBy: locked ? unlockBy : '' }];
  });
  const summary = done ? completion(done, total) : `${rows.length} topics · ${lessonCount(total)}`;
  const compactSummary = done ? `${done} of ${total} lessons done` : summary;
  return { rows, summary, compactSummary };
}

const lessonCount = (total: number) => `${total} ${total === 1 ? 'lesson' : 'lessons'}`;
const completion = (done: number, total: number) => `${done} of ${lessonCount(total)} complete`;
