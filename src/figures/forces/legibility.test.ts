import assert from 'node:assert/strict';
import test from 'node:test';
import { primaryLabelSize, vectorInk } from './legibility.ts';

test('a principal measurement reaches 18px even when the scene or its inset is scaled down',()=>{
  for (const scene of [.68,.82,.9,1.14]) for (const inset of [.82,.85,1]) {
    assert.ok(primaryLabelSize(scene,inset)*scene*inset>=18-1e-10);
  }
  assert.equal(primaryLabelSize(0,1),22);
});

test('weightier arrows keep their tip and orientation at every magnitude, including no arrow at zero',()=>{
  assert.equal(vectorInk(32,32,32,32),null);
  for (const [x,y] of [[88,32],[17,11],[32,33.2],[32,115]]) {
    const arrow=vectorInk(32,32,x,y);
    assert.ok(arrow);
    assert.deepEqual(arrow.tip,[x,y]);
    const [a,b]=arrow.base;
    const dx=x-32,dy=y-32;
    assert.ok((a-32)*dx+(b-32)*dy>0,'base is after tail');
    assert.ok((x-a)*dx+(y-b)*dy>0,'base is before tip');
    assert.ok(Math.abs((a-32)*dy-(b-32)*dx)<1e-8,'same line of action');
    assert.ok(arrow.shaft>0);
  }
});
