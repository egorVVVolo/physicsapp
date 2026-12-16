import type { Lesson } from '../content/types.ts';
import { itemsOf, parseProgress, progressMap, type LessonState, type SavedProgress } from './logic.ts';

/** Use the same validation for single-device reads and prefetched batches. */
export function readProgressPacket(json: string | null, lesson: Lesson, strict: boolean): SavedProgress | null {
  try {
    const saved = parseProgress(json, lesson);
    if (strict && saved && !saved.state.finished && saved.state.index >= itemsOf(lesson).length) {
      throw new Error('Missing lesson step');
    }
    if (strict && json !== null && !saved) {
      // The parser intentionally ignores retired content revisions. For a
      // supported revision, a rejected save isn't permission to start over.
      const raw = JSON.parse(json) as Partial<SavedProgress> | null;
      if (!raw || raw.v !== 2 || raw.lessonId !== lesson.id || !raw.state || !Number.isInteger(raw.state.index)
        || raw.revision === lesson.progressRevision || progressMap(lesson, raw.revision)) {
        throw new Error('Invalid saved lesson');
      }
    }
    return saved;
  } catch (error) {
    if (strict) throw error;
    return null;
  }
}

/** Match the exact lesson location advertised as open work on Home. */
export function hasLessonCheckpoint(lesson: Lesson, state: Pick<LessonState, 'index' | 'finished'>) {
  return !state.finished && Number.isInteger(state.index) && state.index > 0 && state.index < itemsOf(lesson).length;
}
