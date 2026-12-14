// What each puck of the map shows, and which lessons are still locked. A level opens when every lesson of the levels
// before it is finished ("Finish Motion to unlock"). A lesson once begun or finished never locks again.
import type { Level } from '../content/types.ts';

/** gold: finished with the whole Skill check right on your own · done · next · open · locked */
export type PuckState = 'gold' | 'done' | 'next' | 'open' | 'locked';

export type MapLesson = { id: string; title: string; levelId: string; ready: boolean; state: PuckState; started: boolean };

type Learner = { finished: Set<string>; started: Set<string>; gold: (id: string) => boolean };

/** Every lesson in course order with its state, the next one to do, and the level that holds the locked ones back. */
export function mapLessons(levels: Level[], x: Learner): { list: MapLesson[]; next: string; unlockBy: string } {
  const refs = levels.flatMap((l) => l.lessons.map((r) => ({ r, levelId: l.id })));
  const next = refs.find((a) => a.r.ready && !x.finished.has(a.r.id))?.r.id ?? '';
  // the first level not yet finished: it is open, everything after it waits
  const gate = levels.findIndex((l) => l.lessons.some((r) => r.ready && !x.finished.has(r.id)));
  const list = refs.map(({ r, levelId }): MapLesson => {
    const done = x.finished.has(r.id);
    // A previous finish and a current replay draft can both exist. Keep the
    // completion stamp, but name the action after the checkpoint we will open.
    const started = x.started.has(r.id);
    const behind = gate >= 0 && levels.findIndex((l) => l.id === levelId) > gate;
    const state: PuckState = !r.ready ? 'locked' : done ? (x.gold(r.id) ? 'gold' : 'done') : r.id === next ? 'next' : behind && !started ? 'locked' : 'open';
    return { id: r.id, title: r.title, levelId, ready: r.ready === true, state, started };
  });
  return { list, next, unlockBy: gate >= 0 ? levels[gate].title : '' };
}

/** The bottom card's button for the lesson in focus. */
export function dockButton(lesson: MapLesson, unlockBy: string): { label: string; locked: boolean } {
  if (!lesson.ready) return { label: 'Coming soon', locked: true };
  if (lesson.state === 'locked') return { label: `Finish ${unlockBy} to unlock`, locked: true };
  if (lesson.started) return { label: 'Continue', locked: false };
  return { label: lesson.state === 'gold' || lesson.state === 'done' ? 'Play again' : 'Start', locked: false };
}

/** What a screen reader says after a lesson's title. */
export const STATE_WORDS: Record<PuckState, string> = { gold: 'done on your own', done: 'done', next: 'next lesson', open: 'not done yet', locked: 'locked' };
