import type { CourseState } from '../session/useCourseState.ts';

/** An invitation is not permission to replace existing study work. Recheck on
 * the final tab, which has its own fresh device read. */
export function isNewLearner(state: CourseState) {
  return state.loaded && !state.finished.size && !Object.keys(state.saved).length
    && !state.profile.onboarded && !state.profile.exam && !state.streak.days.length
    && !Object.values(state.lastRuns).some(Boolean);
}

/** Another tab may save work after Me's focus read. Invalidate this tour's
 * first-run invitation instead of taking the learner past Home's resume list. */
export function studyChanged(key: string | null) {
  return key === null || /^(progress|runs|finished|profile|streak|memory)\//.test(key);
}
