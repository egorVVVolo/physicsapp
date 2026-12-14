import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from './lessons.ts';
import { questionIds, type Screen } from './types.ts';
import { forcesDisplay } from './forces-display.ts';

const ids = ['free-body', 'f-ma', 'normal-reaction', 'terminal-velocity'];

test('the cyclist uses spaced measurement axes without altering its saved calibration', () => {
  const raw = lessons['terminal-velocity'].skillCheck.find(s => s.id === 'cyclist')!;
  assert.ok(raw.kind === 'build' && raw.fig?.kind === 'plot');
  const visible = forcesDisplay('terminal-velocity', raw);
  assert.ok(visible.fig?.kind === 'plot');
  assert.equal(visible.fig.measured, true);
  assert.equal(raw.fig.measured, undefined);
  assert.deepEqual(visible.fig.points, raw.fig.points);
  assert.deepEqual(visible.fig.points.at(-1), { x: 8, y: 30 });
});

test('short alternatives are distinct and still state the same correct physics', () => {
  for (const [lesson, id, answer] of [
    ['free-body', 'foot', 'S to the right'],
    ['free-body', 'ice', 'Cannot tell'],
    ['free-body', 'hook-again', 'The rope shares the load'],
    ['f-ma', 'first-a', 'a = (T − F) ÷ m'],
    ['f-ma', 'puck', 'Weight and support'],
    ['f-ma', 'hook-again', 'Net force: 50 to 200 N'],
    ['terminal-velocity', 'chute-dir', 'Up, then zero'],
    ['terminal-velocity', 'down', 'Falls towards terminal speed'],
  ]) {
    const raw = [...lessons[lesson].story, ...lessons[lesson].skillCheck].find(s => s.id === id)!;
    const visible = forcesDisplay(lesson, raw);
    const options = visible.kind === 'build' ? visible.choose!.options : visible.kind === 'choice' ? visible.options : [];
    assert.equal(new Set(options.map(o => o.label)).size, options.length);
    assert.deepEqual(options.filter(o => o.correct).map(o => o.label), [answer]);
  }
});
function contract(s: Screen): unknown {
  if (s.kind === 'examCard') return s.parts.map(part => [part.id, part.command, part.marks, part.kind, part.kind === 'build' ? part.build : part.kind === 'order' ? part.steps.map(p => p.id) : part.options.map(o => [o.id, o.correct])]);
  if (s.kind === 'build') return [s.equation, s.boxes, s.chips, s.result, s.choose?.options.map(x => [x.id, x.correct, x.hint])];
  if (s.kind === 'spotError') return s.lines.map(x => [x.id, x.wrong]);
  if (s.kind === 'order') return s.steps.map(x => x.id);
  if (s.kind === 'choice' || s.kind === 'tapFig') return s.options.map(x => [x.id, x.correct]);
  if (s.kind === 'sort') return s.items.map(x => [x.id, x.bin, x.label]);
  if (s.kind === 'graphPick') return s.graphs.map(x => [x.id, x.correct, x.fig]);
  if (s.kind === 'estimate') return [s.scale, s.answer, s.tolerance];
  return s;
}

for (const id of ids) {
  test(`${id}: lesson and revision copy keep archived answers, question IDs, marks and bank records`, () => {
    const lesson = lessons[id];
    for (const raw of [...lesson.story, ...lesson.skillCheck]) {
      const frozen = JSON.stringify(raw);
      const screen = forcesDisplay(id, raw);
      assert.equal(JSON.stringify(raw), frozen);
      assert.deepEqual(questionIds(screen), questionIds(raw));
      assert.deepEqual(contract(screen), contract(raw));
      assert.equal(forcesDisplay('other', raw), raw);
      assert.deepEqual(forcesDisplay(id, screen), screen);
      if (['choice', 'build', 'estimate', 'tapFig', 'sort', 'spotError', 'order', 'graphPick', 'examCard'].includes(raw.kind)) {
        assert.notEqual(screen, raw, raw.id);
        assert.ok(screen.kind === 'graphPick' ? screen.scene : 'fig' in screen && screen.fig, `${screen.id} needs an observation`);
      }
    }
  });
}
