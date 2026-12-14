import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { course } from '../content/course.ts';
import { type Lesson, questionIds } from '../content/types.ts';
import { itemsOf, parseProgress, startState } from './logic.ts';
import { ribbonOf, trippedUp } from './breakdown.ts';
import { runReviewAnswers } from '../practice/bank.ts';
import { readProgressPacket } from './read-progress.ts';

// The v2 save on 4a42c26 stored only an index, not the step id or revision.
// Keep the original routes independent of the current content. | is the
// Skill check divider, $ the end marker (including any optional challenge).
const routes: Record<string, string> = {
  'free-body': 'intro hook forces fbd motion balance body wall foot friction normal hook-again steeper | table pole ice ladder-card panel-diagram $',
  'f-ma': 'intro hook first-a law lab lab-a mass lab-graph slack double hook-again pull | rocket book-graph puck tow force-direction $',
  'normal-reaction': 'intro hook at-rest weight spring slider what-scales-read slowing second-law calc reading hook-again pairs pair-sort | down-slow scales-sort free-fall passenger contact-pair $',
  'terminal-velocity': 'intro hook start-a drag speeding why-steady terminal chute chute-graph chute-dir peak square vt-build hook-again | cyclist tuck down shuttle $',
  'momentum': 'intro hook first-p p heavy-fast change stop-build total head-on bounce hook-again dropped-sign | skaters drop-error tennis rebound $',
  'collisions': 'intro hook stick conserved stick-graph heavier method apart recoil bounce outside ramp head-on hook-again | wagons gliders falling release missing-gate $',
  'moments': 'intro hook tom moment line angle pole-x pole-error sense bar hook-again transfer | pedal wheel slide bolt $',
  'balance': 'intro hook sense equilibrium seesaw box cg beam-cg beam two-rules painter painter-left hook-again | barrow moment-about any trestles $',
  'work': 'intro hook mover work angle which handle ramp ramp-error hook-again energy transfer | mower work-sort joule stairs $',
  'ke-gpe': 'intro hook ke10 kinetic why-square ek-graph gpe car-park crane van square ratio hook-again | cricket braking half-speed serve $',
  'conservation': 'intro hook drop conserve flight losses stores slide longer start-speed sea-speed hook-again forgot | coaster skater ramps freewheel $',
  'power': 'intro hook per-second power fv faster efficiency winch efficient heavier why-cube p-graph at-12 hook-again | car max-eff lift-power crane energy-ledger $',
  'density-upthrust': 'intro hook volume density upthrust weigh deeper floating float-sink pushed level hook-again denser | balloon forces river ice $',
  'viscosity': 'intro hook heavier viscosity terminal vt-graph flow flow-sort flowTap stokes lab hook-again warm | castor stokes-sort bubble fall-method viscosity-trace $',
  'hooke': 'intro hook stiffness law graph pull error object half hook-again lines transfer | launcher pair-error coils side-by-side $',
  'young': 'intro hook strain law stress graph material young error cp2 long-thin gradient hook-again | extension elastic-why halved steel-wire $',
  'material-graphs': 'intro hook elastic-sort elastic points elastic-limit uts ductile brittle load release left-strain hook-again | breaking unloading describe copper-wire $',
  'strain-energy': 'intro hook energy work graph formula curve softer times hook-again error chain | stretch wire-error band ball-up wire-test $',
};

test('pre-lab checkpoints reopen the same step, including Skill check and completion', () => {
  assert.deepEqual(Object.keys(routes), course.levels.slice(1).flatMap(l => l.lessons.filter(r => r.ready).map(r => r.id)));
  for (const [id, route] of Object.entries(routes)) {
    const lesson = lessons[id];
    const current = itemsOf(lesson);
    const steps = current.map(item => item.kind === 'screen' ? item.screen.id : '|').concat('$');
    const old = route.split(' ');
    for (const [index, step] of old.entries()) {
      // Use only historical steps: a newly inserted transfer cannot inherit a score.
      const prior = old.slice(0, index).flatMap(name => {
        const item = current[steps.indexOf(name)];
        return item?.kind === 'screen' ? questionIds(item.screen) : [];
      });
      const exam = lesson.skillCheck.find(screen => screen.kind === 'examCard');
      const examAt = exam ? old.indexOf(exam.id) : -1;
      const marked = exam && examAt >= 0 && examAt <= index ? exam.parts.slice(0, index === examAt ? 1 : exam.parts.length) : [];
      const state = {
        ...startState, index, activeMs: 54321, lastAt: 12345, finished: step === '$',
        outcomes: Object.fromEntries(prior.map((key, j) => [key, ['assisted', 'revealed', 'independent'][j % 3]])),
        marks: Object.fromEntries(marked.map(part => [exam!.id + '.' + part.id, [Math.floor(part.marks / 2), part.marks]])),
        wrong: prior.length ? { [prior[0]]: ['first'] } : {},
      };
      const packet = JSON.stringify({ v: 2, lessonId: id, state, updatedAt: 12345 });
      const saved = readProgressPacket(packet, lesson, true);
      assert.ok(saved, id + '/' + step);
      assert.equal(steps[saved.state.index], step, id + '/' + step);
      assert.deepEqual(saved.state, { ...state, index: saved.state.index });
      assert.equal(saved.revision, lesson.progressRevision);
      assert.deepEqual(parseProgress(JSON.stringify(saved), lesson), saved);
    }
  }
});

test('missing revision is opt-in and does not shadow a compatible older map', () => {
  const lesson: Lesson = { ...lessons.momentum, progressRevision: 2, resumeFrom: undefined,
    olderResumes: [{ revision: undefined, indices: [0, 3] }] };
  const draft = { v: 2, lessonId: 'momentum', updatedAt: 10,
    state: { ...startState, index: 1, outcomes: { 'first-p': 'assisted' }, marks: { 'rebound.a': [1, 2] } } };
  const raw = JSON.stringify(draft);
  for (const restored of [parseProgress(raw, lesson), readProgressPacket(raw, lesson, true)]) {
    assert.equal(restored?.state.index, 3);
    assert.deepEqual(restored?.state.marks, draft.state.marks);
    assert.equal(restored?.revision, 2);
  }
  assert.equal(readProgressPacket(raw, { ...lesson, olderResumes: undefined }, true), null);
  const damaged = JSON.stringify({ ...draft, state: { ...draft.state, index: 8 } });
  assert.equal(readProgressPacket(damaged, lesson, false), null);
  assert.throws(() => readProgressPacket(damaged, lesson, true), /Invalid saved lesson/);
  const unfinished = JSON.stringify({ ...draft, revision: 2, state: { ...draft.state, index: itemsOf(lesson).length } });
  assert.throws(() => readProgressPacket(unfinished, lesson, true), /Missing lesson step/);
  const motion = lessons['position-graph'];
  assert.equal(readProgressPacket(JSON.stringify({ ...draft, lessonId: motion.id, state: startState }), motion, true), null);
});

test('resuming beyond a new transfer does not invent a shown answer, a miss or a review card', () => {
  const original = lessons.momentum;
  const before = original.story.length;
  const insertion = { ...original.skillCheck[0], id: 'later-transfer' };
  const indices = Array.from({ length: itemsOf(original).length + 1 }, (_, i) => i < before ? i : i + 1);
  const updated: Lesson = { ...original, story: [...original.story, insertion],
    progressRevision: 1, resumeFrom: { revision: undefined, indices } };
  const outcomes = Object.fromEntries([...original.story, ...original.skillCheck].flatMap(questionIds).map(id => [id, 'independent']));
  const reopen = (index: number, finished = false) => readProgressPacket(JSON.stringify({
    v: 2, lessonId: original.id, updatedAt: 12345, state: { ...startState, index, finished, outcomes },
  }), updated, true)!.state;
  const old = reopen(itemsOf(original).length, true);
  const pending = reopen(before);
  const completed = { ...pending, index: itemsOf(updated).length, finished: true };
  for (const restored of [old, pending, completed]) {
    assert.equal(ribbonOf(updated, restored).counts.revealed, 0);
    assert.deepEqual(trippedUp(updated, restored), []);
    assert.deepEqual(runReviewAnswers(updated, restored), runReviewAnswers(original, restored));
  }
  for (const answer of ['independent', 'assisted', 'revealed'] as const) {
    const current = { ...completed, outcomes: { ...completed.outcomes, [insertion.id]: answer } };
    assert.deepEqual(ribbonOf(updated, current).groups.flatMap(group => group.cells).find(cell => cell.id === insertion.id),
      { id: insertion.id, outcome: answer });
    assert.equal(trippedUp(updated, current).length, answer === 'independent' ? 0 : 1);
    assert.equal(runReviewAnswers(updated, current).find(it => it.key === 'momentum/later-transfer')?.outcome, answer);
  }
});
