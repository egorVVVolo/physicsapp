import test from 'node:test';
import assert from 'node:assert/strict';
import { fitPhonePages, packBlocks, pageOfBlock } from './page-fit.ts';

test('a short screen does not pay for navigation; an exact fit is not split', () => {
  assert.deepEqual(fitPhonePages([{ height: 100 }, { height: 178 }], 298, 20, 44),
    [{ from: 0, to: 2, height: 298 }]);
});

test('keeps the question with its answer controls, not on the preceding diagram', () => {
  assert.deepEqual(fitPhonePages([{ height: 230 }, { height: 65, keepWithNext: true }, { height: 180 }], 360, 12, 44),
    [{ from: 0, to: 1, height: 230 }, { from: 1, to: 3, height: 257 }]);
});

test('invisible optional sections consume no room; a single large interaction is not clipped', () => {
  const pages = packBlocks([{ height: 100 }, { height: 0 }, { height: 550 }, { height: 70 }, { height: 0 }], 300, 12);
  assert.deepEqual(pages, [{ from: 0, to: 2, height: 100 }, { from: 2, to: 3, height: 550 }, { from: 3, to: 5, height: 70 }]);
  assert.equal(pageOfBlock(pages, 3), 2);
});

test('reserving navigation never omits, repeats or reorders a block at any viewport', () => {
  const blocks = [0, 162, 85, 49, 88, 350, 28, 62, 100, 0].map((height, i) => ({ height, keepWithNext: i % 3 === 1 }));
  for (let h=100; h<=900; h+=3) {
    const pages = fitPhonePages(blocks, h, 16, 44);
    const indices = pages.flatMap(p => Array.from({length:p.to-p.from}, (_,i) => p.from+i));
    assert.deepEqual(indices, blocks.map((_,i)=>i));
    for (const [i,p] of pages.entries()) {
      if (p.height > h - (pages.length > 1 ? 44 : 0))
        assert.equal(blocks.slice(p.from,p.to).filter(b=>b.height>0).length,1);
      assert.equal(pageOfBlock(pages,p.from),i);
    }
  }
});
