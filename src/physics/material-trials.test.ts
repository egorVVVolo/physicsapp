import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compressedBlock, cycleSamples, measuredStrips, stripWork, gaugeTest, stopTest } from './material-trials.ts';

test('compressing the same material at the same load: double area, half the stress and shortening, unchanged modulus', () => {
  for (const area of [25, 50, 75, 100]) {
    const m = compressedBlock(area);
    assert.ok(Math.abs(m.stress * area - 150) < 1e-8);
    assert.ok(Math.abs(m.stress / (m.shortening / 20) - 1500) < 1e-8);
    assert.ok(Math.abs(m.shortening * area - 2) < 1e-8);
  }
  assert.equal(compressedBlock(100).shortening, compressedBlock(50).shortening / 2);
});

test('one sample per load; nonlinear at 3 N before any detectable set at 4 N', () => {
  assert.deepEqual(cycleSamples.map(p => p.load), [0,1,2,3,4,5]);
  assert.ok(cycleSamples.every((s, i) => s.after >= 0 && s.peak >= s.after && (!i || cycleSamples[i-1].peak < s.peak)));
  assert.equal(cycleSamples[2].peak, 2 * cycleSamples[1].peak);
  assert.ok(Math.abs(cycleSamples[3].peak - 3 * cycleSamples[1].peak) > .05);
  assert.deepEqual(cycleSamples.map(p => p.after > 0), [false,false,false,false,true,true]);
});

test('a separate calliper test, a compressed stop under preload and actual strip widths determine the three answers', () => {
  assert.equal(gaugeTest.diameters.reduce((s,n) => s+n,0) / 3, 0.50);
  assert.equal(Math.round(gaugeTest.modulusGPa), 200);
  assert.ok(Math.abs(stopTest.force - 21) < 1e-9);
  assert.equal(measuredStrips.at(-1)?.x, 6);
  assert.ok(Math.abs(stripWork(measuredStrips) - 0.220) < 1e-9);
  assert.ok(Math.abs(stripWork([{x:1,y:3},{x:2,y:5},{x:5,y:7}]) - 0.220) < 1e-9);
});
