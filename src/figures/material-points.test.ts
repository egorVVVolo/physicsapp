import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DUCTILE, materialPointIds, materialPointTargets, pointBadge, sketchGeometry } from './material-points.ts';
import { readingMaterialGraphs } from '../content/reading-material-graphs.ts';
import { stressStrainYoung } from '../content/stress-strain-young.ts';

test('compact stress–strain radio areas are disjoint, fully on the paper, and centred on their letter', () => {
  const {X,Y}=sketchGeometry(false);
  const fields=materialPointTargets(X,Y);
  for(const w of [288,290,358,360]) {
    const scale=w/340;
    for(const a of fields){
      const size=Math.max(44,a.w*scale);
      const c=pointBadge(a.id,X,Y,true);
      assert.ok(Math.abs((a.x*scale+size/2)-c.x*scale)<0.001);
      assert.ok(a.x*scale>=0 && a.x*scale+size<=w);
      for(const b of fields){
        if(a===b)continue;
        assert.ok(Math.abs(a.x-b.x)*scale>=size || Math.abs(a.y-b.y)*scale>=size,
          `at ${w}px, letters ${a.id} and ${b.id} must not share a hit area`);
      }
    }
  }
});

test('spoken point descriptions expose the plotted order and shape, not the physical interpretation',()=>{
  const {X,Y}=sketchGeometry(false);
  const fields=materialPointTargets(X,Y);
  assert.deepEqual(fields.map(t=>t.id),materialPointIds);
  assert.ok(DUCTILE.P.x<DUCTILE.E.x && DUCTILE.E.x<DUCTILE.Y.x && DUCTILE.Y.y<DUCTILE.U.y && DUCTILE.B.y<DUCTILE.U.y);
  assert.match(fields.find(t=>t.id==='E')!.label,/curved rise before/);
  assert.doesNotMatch(fields.map(t=>t.label).join(' '),/elastic limit|ultimate tensile stress|yield stress/);
});

test('elastic recovery comes from unloading, not simply the point where a loading curve bends',()=>{
  const q=readingMaterialGraphs.story.find(s=>s.id==='elastic-limit');
  assert.ok(q?.kind==='tapFig');
  assert.match(q.prompt,/Unloading tests/);
  assert.match(q.why,/loading curve alone cannot establish/);
  assert.deepEqual(q.options.filter(o=>o.correct).map(o=>o.id),['E']);
});

test('the Young modulus order uses the original cross-section and the fitted proportional-region slope',()=>{
  const q=stressStrainYoung.skillCheck.find(s=>s.id==='elastic-why');
  assert.ok(q?.kind==='order');
  assert.deepEqual(q.steps.map(s=>s.id),['past','curve','gradient','young']);
  assert.match(q.steps[1].text,/Fit a straight line using only/);
  assert.match(q.steps[3].text,/original wire length and area/);
  assert.match(q.why,/proportional and elastic limits need not coincide/);
});
