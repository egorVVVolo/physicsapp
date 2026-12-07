import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { course } from '@/content/course';
import { lessons } from '@/content/lessons';
import { loadFinishedLessons, loadProgress } from '@/session/storage';

const refs = course.levels.flatMap((l) => l.lessons.map((r) => ({ r, levelId: l.id })));
/** A replay clears the active run, not the card the learner already earned. */
export function useNotebook() {
  const [finished, setFinished] = useState<Set<string> | null>(null);
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      Promise.all([
        loadFinishedLessons(),
        ...Object.values(lessons).map(async (l) => [l.id, (await loadProgress(l))?.state.finished === true] as const),
      ]).then(([ever, ...runs]) => {
        if (alive) setFinished(new Set([...ever, ...runs.filter(([, done]) => done).map(([id]) => id)]));
      });
      return () => {
        alive = false;
      };
    }, []),
  );
  const cards = finished ? refs.filter((x) => finished.has(x.r.id) && lessons[x.r.id]) : [];
  const next = finished ? refs.find((x) => x.r.ready && !finished.has(x.r.id)) : undefined;
  return { loaded: finished !== null, cards, next, total: refs.length };
}
