import test from 'node:test';
import assert from 'node:assert/strict';
import { anchorInResults, backInResults, overviewResults, resultPages } from './resultPages.ts';

const budget = { room: 304, rows: Array(10).fill(56), more: 44, pager: 44, notice: 0, full: 88, compact: 44 };

test('one sheet at a time, beginning at the first lesson not on the overview', () => {
  const view = resultPages(budget);
  assert.equal(view.count, 3);
  assert.equal(view.compact, false);
  assert.deepEqual(view.starts, [0, 3, 7]); // 4–7, then 8–10 (not a repeat of 1–3)
  const large = resultPages({ ...budget, room: 900 });
  assert.deepEqual(large.starts, [0, 3, 9]);
  const short = resultPages({ ...budget, rows: [56, 70], room: 126, full: 0, compact: 0 });
  assert.equal(short.count, 2);
  assert.deepEqual(short.starts, [0]);
});

test('measure wraps and compact the action before discarding a row', () => {
  const wraps = { ...budget, rows: [56, 78, 56, 78, 78, 56, 56, 78, 78, 56] };
  assert.deepEqual(resultPages(wraps), { count: 3, compact: true, starts: [0, 3, 6, 9] });
  const narrow = resultPages({ ...wraps, room: 245 });
  assert.equal(narrow.count, 2);
  assert.equal(narrow.compact, true);
  assert.deepEqual(narrow.starts, [0, 2, 4, 7, 9]);
  // Once open, a missing recommendation cannot shift the boundary to lesson 4.
  const all = resultPages({ ...wraps, room: 245, full: 0, compact: 0, splitAt: narrow.count });
  assert.deepEqual(all.starts, narrow.starts);
  assert.equal(resultPages({ ...budget, room: 248, notice: 42, full: 0, compact: 0 }).count, 2);
});

test('at every text size each row appears exactly once, no oversized groups or runaway paging', () => {
  for (let room = 0; room <= 520; room += 8) for (let splitAt = 1; splitAt <= 3; splitAt++) {
    const rows = [49, 56, 65, 87, 94, 103, 113, 62, 80, 46];
    const { starts, count } = resultPages({ ...budget, rows, room, splitAt });
    assert.ok(count >= 1 && count <= 3);
    assert.ok(starts.includes(splitAt));
    assert.equal(starts[0], 0);
    for (const [i, start] of starts.entries()) {
      const end = starts[i + 1] ?? rows.length;
      assert.ok(end > start && end - start <= 6);
      if (end > start + 1) assert.ok(rows.slice(start, end).reduce((a,b) => a+b, 0) <= room - budget.pager);
    }
  }
  assert.equal(resultPages({ ...budget, rows: [] }).count, 0);
});

test('detail, page, overview, close: Back does not lose the originating lesson page', () => {
  const page = { kind: 'all', anchorId: 'motion-workout', firstHiddenId: 'velocity-graph' } as const;
  assert.deepEqual(backInResults({ ...page, kind: 'detail', lessonId: 'motion-workout', returnTo: 'all' }), page);
  assert.deepEqual(backInResults({ kind: 'detail', lessonId: 'average-speed', returnTo: 'summary' }), overviewResults);
  assert.deepEqual(backInResults(page), overviewResults);
  assert.equal(backInResults(overviewResults), null);
});

test('after resizing in detail, Back keeps the tapped row visible even if the old range has split', () => {
  const page = { kind: 'all', anchorId: 'adding-vectors', firstHiddenId: 'velocity-graph' } as const;
  const detail = { ...page, kind: 'detail', lessonId: 'motion-workout', returnTo: 'all' } as const;
  const ids = ['a', 'b', 'c', 'velocity-graph', 'd', 'e', 'f', 'adding-vectors', 'one-clock', 'motion-workout'];
  const anchor = ids.indexOf(anchorInResults(page, detail)!);
  const start = (room: number) => resultPages({ ...budget, room, splitAt: 3 }).starts.findLast(i => i <= anchor);
  assert.equal(start(304), 7); // 8–10 of 10
  assert.equal(start(570), 9); // 10 of 10; lesson 8 moved onto the previous page
  assert.equal(anchorInResults({ ...page, anchorId: 'velocity-graph' }, detail), 'velocity-graph');
  assert.equal(anchorInResults(page), 'adding-vectors');
});
