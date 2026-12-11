import test from 'node:test';
import assert from 'node:assert/strict';
import { levelColumns, type Column } from './progress3d.ts';

const tone = { top: '#12B5FE', left: '#0A9CC5', right: '#00689F' };
const pale = { top: '#E4F6FF', left: '#C9E9F9', right: '#AAD9F9' };
const slab = { top: '#CACBCC', left: '#A8A9AA', right: '#B8B9BA' };
const base = { tone, pale };

test('lesson counts never determine the height of a Me key', () => {
  const keys: Column[] = [{ id: 'motion', total: 10, done: 1, ...base }, { id: 'fluids', total: 2, done: 1, ...base }];
  const a = levelColumns(keys, slab), b = levelColumns([{ ...keys[0], done: 8, total: 20 }, keys[1]], slab);
  const height = ({ top, base }: { top: number; base: number }) => base - top;
  assert.equal(height(a.columns[0]), height(b.columns[0]));
  assert.ok(height(a.columns[1]) > height(a.columns[0]));
  assert.ok(height(a.columns[1]) - height(a.columns[0]) < 5);
  assert.notEqual(a.columns[0].xml, b.columns[0].xml, 'The same geometry still changes its fill');
});

test('zero-count keys stay pale and full-height, with no divide-by-zero points', () => {
  const inputs = [
    { id: 'motion', total: 0, done: 0, ...base },
    { id: 'forces', total: 4, done: 7, ...base },
  ];
  const art = levelColumns(inputs, slab);
  assert.ok(art.columns.every(c => c.base - c.top > 40 && !/NaN|Infinity/.test(c.xml)));
  assert.match(art.columns[0].xml, /#C9E9F9/);
  assert.doesNotMatch(art.columns[0].xml, /#0A9CC5/);
  assert.match(art.columns[1].xml, /#0A9CC5/);
  assert.doesNotMatch(art.columns[1].xml, /#C9E9F9/);
});

test('all six isometric key centres match their non-overlapping touch bands', () => {
  const keys: Column[] = ['motion','forces','momentum-moments','energy','fluids','materials']
    .map(id => ({ id, done: 0, total: 4, ...base }));
  const art = levelColumns(keys, slab);
  for (const width of [288, 343, 358, 398, 420]) {
    const step = width / keys.length;
    art.columns.forEach((column, i) => {
      const centre = column.cx * width / art.width;
      assert.ok(Math.abs(centre - (i + .5) * step) < 1, `${width}, ${i}, ${centre}`);
      assert.ok(step >= 44);
    });
  }
});
