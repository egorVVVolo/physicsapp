import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from '../../content/lessons.ts';
import { checkBuild, solvedFilled } from '../../session/build.ts';
import { materialsPlacement } from './materials-fill.ts';

test('a same-length metre cue describes only the right magnitude in its own box', () => {
  for (const [lesson, screen, box, alternative] of [
    ['hooke','stiffness','Δx','cm'], ['hooke','hook-again','Δx','cm'],
    ['young','stress','d','mm'], ['material-graphs','breaking','d','mm'],
    ['strain-energy','energy','Δx','cm'], ['strain-energy','stretch','Δx','cm'],
    ['strain-energy','ball-up','Δx','cm'],
  ] as const) {
    const l = lessons[lesson];
    const raw = [...l.story, ...l.skillCheck].find(s => s.id === screen);
    const part = raw?.kind === 'examCard' ? raw.parts[0] : undefined;
    const build = part?.kind === 'build' ? {...part.build, kind:'build' as const, id:screen, prompt:'', why:''} : raw;
    assert.ok(build?.kind === 'build');
    const key = lesson + '/' + screen + (part ? '.' + part.id : '');
    const right = solvedFilled(build);
    const sameLength = {...right,[box]:alternative};
    const other = Object.keys(right).find(b => b !== box)!;
    const swapped = {...right,[other]:alternative};
    assert.equal(checkBuild(build, sameLength).ok, false);
    assert.deepEqual(checkBuild(build, sameLength).wrongBoxes, [box]);
    assert.equal(materialsPlacement(key, sameLength, [box]), 'metres');
    assert.equal(materialsPlacement(key, swapped, [other]), 'misplaced');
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
