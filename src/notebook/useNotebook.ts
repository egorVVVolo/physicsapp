import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { course } from '@/content/course';
import { lessons } from '@/content/lessons';
import { loadFinishedLessons, loadProgress } from '@/session/storage';

const refs = course.levels.flatMap((l) => l.lessons.map((r) => ({ r, levelId: l.id })));
/** A replay clears the active run, not the card the learner already earned. */
export function useNotebook() {
  const [history, setHistory] = useState<{ finished: Set<string>; started: Set<string> } | null>(null);
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      Promise.all([
        loadFinishedLessons(),
        ...Object.values(lessons).map(l => loadProgress(l)),
      ]).then(([ever, ...runs]) => {
        if (!alive) return;
        const finished = new Set(ever);
        const started = new Set<string>();
        for (const run of runs) {
          if (run?.state.finished) finished.add(run.lessonId);
          else if (run && run.state.index > 0) started.add(run.lessonId);
        }
        setHistory({ finished, started });
      });
      return () => {
        alive = false;
      };
    }, []),
  );
  const finished = history?.finished;
  const cards = finished ? refs.filter((x) => finished.has(x.r.id) && lessons[x.r.id]) : [];
  const next = finished ? refs.find((x) => x.r.ready && !finished.has(x.r.id)) : undefined;
  return { loaded: history !== null, cards, next, total: refs.length, started: history?.started };
}
