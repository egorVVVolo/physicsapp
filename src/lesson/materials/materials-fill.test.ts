import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from '../../content/lessons.ts';
import { trippedUp } from '../../session/breakdown.ts';
import { checkBuild, solvedFilled } from '../../session/build.ts';
import { recordMarks, recordOutcome, recordWrong, startState } from '../../session/logic.ts';
import { materialsPlacement } from './materials-fill.ts';

function* unitBoards() {
  for (const [lessonId, screen, box, alias] of [
    ['hooke','stiffness','Δx','cm'], ['hooke','hook-again','Δx','cm'],
    ['young','stress','d','mm'], ['material-graphs','breaking','d','mm'],
    ['strain-energy','energy','Δx','cm'], ['strain-energy','stretch','Δx','cm'],
    ['strain-energy','ball-up','Δx','cm'],
  ] as const) {
    const lesson = lessons[lessonId];
    const raw = [...lesson.story, ...lesson.skillCheck].find(s => s.id === screen);
    const part = raw?.kind === 'examCard' ? raw.parts[0] : undefined;
    const build = part?.kind === 'build' ? {...part.build, kind:'build' as const, id:screen, prompt:'', why:''} : raw;
    assert.ok(build?.kind === 'build');
    const id = screen + (part ? '.' + part.id : '');
    const key = lessonId + '/' + id;
    const right = solvedFilled(build);
    const other = Object.keys(right).find(b => b !== box)!;
    yield {lesson, key, build, id, part, right, box, other, alias,
      sameLength:{...right,[box]:alias}, displaced:{...right,[other]:alias}};
  }
}

test('a same-length metre cue describes only the right magnitude in its own box', () => {
  for (const {key, build, box, right, other, sameLength, displaced} of unitBoards()) {
    assert.equal(checkBuild(build, sameLength).ok, false);
    assert.deepEqual(checkBuild(build, sameLength).wrongBoxes, [box]);
    assert.equal(materialsPlacement(key, sameLength, [box]), 'metres');
    assert.equal(materialsPlacement(key, displaced, [other]), 'misplaced');
    assert.equal(materialsPlacement(key, {...sameLength,[other]:right[box]}, [box,other]), undefined);
    assert.equal(materialsPlacement(key, right, []), undefined);
    assert.equal(materialsPlacement(key + '|salt', sameLength, [box]), undefined);
    assert.equal(materialsPlacement(undefined, sameLength, [box]), undefined);
  }
});

test('same id elsewhere, 150 m, 340 Pa, 6.0 m and the wrong radius are not equivalent-unit misses', () => {
  for (const key of ['conservation/hook-again','young/hook-again','material-graphs/hook-again','strain-energy/ball-up.b']) {
    assert.equal(materialsPlacement(key, {'Δx':'cm'}, ['Δx']), undefined);
  }
  assert.equal(materialsPlacement('strain-energy/stretch', {'Δx':'cmAsM'}, ['Δx']), undefined);
  assert.equal(materialsPlacement('material-graphs/breaking', {'σ':'mpa'}, ['σ']), undefined);
  assert.equal(materialsPlacement('young/stress',{d:'radius'},['d']), undefined);
});

test('a saved chip id is not a record of the box: keep SI recaps useful but neutral', () => {
  for (const {lesson, key, build, id, part, right, box, other, alias, sameLength, displaced} of unitBoards()) {
    function record(filled: typeof right) {
      const bad = checkBuild(build, filled).wrongBoxes;
      let state = startState;
      for (const b of bad) state = recordWrong(state, id, filled[b]!);
      const got = part ? Math.max(0, part.marks - bad.length) : 0;
      if (part) state = recordMarks(state, id, [got, part.marks]);
      return recordOutcome(state, id, got ? 'assisted' : 'revealed');
    }
    const a = record(sameLength), b = record(displaced), swapped = record({...displaced,[box]:right[other]});
    assert.deepEqual(a, b, key);
    assert.deepEqual(a.wrong[id], [alias]);
    if (part) assert.deepEqual(a.marks?.[id], [1,2]);
    assert.deepEqual(swapped.wrong[id], [alias, right[other]]);
    for (const state of [a, b, swapped]) {
      const before = JSON.stringify(state);
      const note = trippedUp(lesson,state).find(item => item.id === id)!;
      assert.equal(note.picked, build.chips.find(c => c.id === alias)!.label.replaceAll('\u00a0',' '));
      assert.doesNotMatch(note.note, /right length|correct length|wrong length/i);
      assert.match(note.note, /metres/);
      assert.match(note.note, alias === 'cm' ? /Δx.*100\b/ : /\bd\b.*1000\b/);
      assert.equal(JSON.stringify(state), before);
    }
  }
});
