// Read-only projection. Neither a diagnostic profile nor a running write session is required.
import { lessons } from '../../content/lessons.ts';
import { freshItem, FRESH_COURSE_ID } from '../../practice/fresh-bank.ts';
import { gradeFresh } from '../../practice/fresh-player.ts';
import { FRESH_KEY, readFreshHistory } from '../../practice/fresh-state.ts';
import { isDue, parseMemory } from '../../practice/memory.ts';
import { dayKey } from '../streak.ts';
import { runSkillCheckIds } from '../run-skill-check.ts';
import { isSelfMarked } from '../self-marking.ts';
import type { Run } from '../logic.ts';
import { checks, pilots, practice, type Skill } from './graph.ts';
import { projectSkills, type Observation } from './model.ts';

type ReadOnlyDevice = { getItem(key: string): Promise<string | null> };
const keys = ['finished/v1', 'memory/v1', FRESH_KEY, ...pilots.map(id => 'runs/v1/' + id)];
export const cues = new Map([
  ['tennis/speeds', 'What sign does velocity have after the bounce?'],
  ['tennis/toward', 'Which way does the change in momentum point?'],
  ['rebound.a/plus', 'Which direction did you choose as positive?'],
  ['rebound.a/grams', 'How many kilograms are in 500 g?'],
  ['skaters/plusB', 'If east is positive, what sign does west have?'],
  ['carriage-acceleration/alt1', 'Is the height of the line a velocity or an acceleration?'],
  ['carriage-acceleration/alt2', 'Compare the two speeds without their signs.'],
]);

function requireData(ok: unknown): asserts ok {
  if (!ok) throw Error('Incomplete study history');
}

export async function readKnowledge(device: ReadOnlyDevice, now: number) {
  try {
    requireData(Number.isSafeInteger(now) && now >= 0 && now <= 8.64e15);
    const read = () => Promise.all(keys.map(key => device.getItem(key)));
    const values = await read();
    // Reject a moving snapshot rather than publishing a mixture across a finish or reset.
    const again = await read();
    requireData(values.every((v, i) => v === again[i] && (v === null || typeof v === 'string')));
    const [done, memoryJson, fresh, ...runs] = values;
    const finished: unknown = JSON.parse(done ?? '[]');
    requireData(Array.isArray(finished) && finished.every(x => typeof x === 'string'));
    const memory = parseMemory(memoryJson, {});
    if (memoryJson !== null) {
      const raw = JSON.parse(memoryJson);
      requireData(raw?.v === 1 && raw.cards && typeof raw.cards === 'object' && !Array.isArray(raw.cards)
        && Object.keys(raw.cards).length === Object.keys(memory.cards).length);
    }
    const rows: Observation[] = [];
    const due = new Set<Skill>();
    const today = dayKey(new Date(now));
    const uncertain = new Set<Skill>();
    for (const [i, id] of pilots.entries()) {
      const history: Run[] = JSON.parse(runs[i] ?? '[]');
      requireData(Array.isArray(history) && (!history.length || finished.includes(id)));
      const lesson = lessons[id];
      for (const run of history) {
        requireData(run && Number.isSafeInteger(run.at) && run.at >= 0 && run.at <= now &&
          Number.isFinite(run.ms) && run.ms >= 0 && run.outcomes && run.wrong &&
          [run.outcomes, run.wrong, run.marks ?? {}].every(x => typeof x === 'object' && !Array.isArray(x)));
        const allowed = runSkillCheckIds(lesson, run);
        for (const [part, [skill, family, format, max]] of Object.entries(checks[id])) {
          if (!allowed.includes(part) || isSelfMarked(lesson, part) || !Object.hasOwn(run.outcomes, part)) continue;
          const outcome = run.outcomes[part];
          const wrong = run.wrong[part] ?? [];
          requireData(['independent','assisted','revealed'].includes(outcome) &&
            Array.isArray(wrong) && wrong.every(x => typeof x === 'string') &&
            !(wrong.length && outcome === 'independent'));
          const score = run.marks?.[part];
          if (part.includes('.') && !score) {
            uncertain.add(skill);
            continue;
          }
          if (score) {
            requireData(Array.isArray(score) && score.length === 2 && score[1] === max &&
              Number.isInteger(score[0]) && score[0] >= 0 && score[0] <= max &&
              (outcome === 'independent') === (score[0] === max));
          }
          const result = outcome === 'independent' ? 'solo' :
            score && score[0] > 0 ? 'partial' : outcome;
          rows.push({ id: 'run/' + id + '/' + run.at + '/' + part, at: run.at, skill, family, format, earliestAt:null,
            result, first: result === 'solo' ? 'right' : wrong.length ? 'wrong' : 'unknown',
            historyLimited: history.length >= 5 || (memory.cards[id + '/' + part]?.n ?? 0) > history.length,
            cue: cues.get(part + '/' + wrong[0]) });
        }
      }
      for (const [part, [skill]] of Object.entries(checks[id])) {
        const card = memory.cards[id + '/' + part];
        if (!card) continue;
        requireData(card.seen <= today);
        if (isDue(card, today)) due.add(skill);
        // Review cards can veto a shortcut, but never add a second piece of evidence.
        if (card.last !== 'independent' || card.n > history.length) uncertain.add(skill);
      }
      // runs/v1 retains five runs. At capacity there is no proof of first exposure.
      if (history.length >= 5) for (const [skill] of Object.values(checks[id])) uncertain.add(skill);
    }
    for (const set of readFreshHistory(fresh)) {
      if (!set.complete || set.starter || set.courseId !== FRESH_COURSE_ID) continue;
      requireData(set.startedAt <= set.finishedAt && set.finishedAt <= now);
      for (const [i, attempt] of set.attempts.entries()) {
        const skill = practice.get(attempt.itemId);
        if (!skill) continue;
        const item = freshItem(attempt.itemId);
        requireData(item && !item.starter && item.familyId === set.familyIds[i] && item.skillId === set.skillId &&
          item.courseIds.includes(set.courseId) && (!set.lessonId || set.lessonId === item.lessonId) &&
          finished.includes(item.lessonId) && item.prerequisites.every(id => finished.includes(id)));
        requireData(attempt.firstAnswer && attempt.submitted && attempt.outcome && attempt.checked &&
          attempt.firstTryCorrect !== null && gradeFresh(item, attempt.firstAnswer) === attempt.firstTryCorrect &&
          gradeFresh(item, attempt.submitted) === attempt.correct);
        const result = attempt.outcome === 'independent' ? 'solo'
          : attempt.outcome === 'incorrect' ? 'miss' : attempt.outcome;
        rows.push({ id: 'fresh/' + set.sessionId + '/' + item.id, skill, family: item.familyId,
          format: item.screen.kind === 'choice' ? 'recognise' : 'apply', at: set.finishedAt, earliestAt:set.startedAt, result,
          first: attempt.usedHint || attempt.solutionBeforeCorrect ? 'unknown' : attempt.firstTryCorrect ? 'right' : 'wrong' });
      }
    }
    const report = projectSkills(rows, now, due);
    for (const skill of uncertain) {
      const profile = report.profiles[skill];
      if (profile.action === 'offer-shorter') profile.action = 'transfer';
    }
    return report;
  } catch {
    // Caller must keep the previous good view. An I/O error is not a blank learner.
    return { complete: false as const, profiles: null };
  }
}
