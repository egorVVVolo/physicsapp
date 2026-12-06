import { course } from '../content/course.ts';
import { readyRefs } from '../session/progress.ts';

/** The same course order the map opens in, not a guess about the last lesson visited.
 * Only real lessons count; old or unknown finished ids cannot complete a course. */
export function coursePreview(finished: ReadonlySet<string>) {
  const next = readyRefs.find(({ r }) => !finished.has(r.id));
  const done = readyRefs.filter(({ r }) => finished.has(r.id)).length;
  return {
    done, total: readyRefs.length,
    next: next && { id: next.r.id, title: next.r.title, levelId: next.levelId, level: course.levels.find(l => l.id === next.levelId)!.title },
  };
}
