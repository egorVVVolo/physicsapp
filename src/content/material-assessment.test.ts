import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hookesLaw, SPRING as load } from './hookes-law.ts';
import { elasticStrainEnergy, BAND, ANSWERS as bandAnswers } from './elastic-strain-energy.ts';
import { stressStrainYoung, LOAD } from './stress-strain-young.ts';
import { readingMaterialGraphs, BREAK } from './reading-material-graphs.ts';
import { rubberBandDescription, specimenDescription } from './material-specimen.ts';
import { revealed } from '../session/reveal.ts';
import { hookeForce } from '../physics/springs.ts';

test('the paired spring supports one measured load rather than two labelled half-loads', () => {
  const card=hookesLaw.skillCheck.find(q=>q.id==='side-by-side');
  assert.ok(card?.kind==='examCard' && card.fig?.kind==='materialSpecimen' && card.fig.view==='common-load');
  assert.equal(card.fig.totalLoad,load.W);
  assert.ok(Math.abs(card.fig.halfStiffness-100)<1e-10);
  assert.match(specimenDescription(card.fig),/single 3.0 newton/);
  assert.doesNotMatch(specimenDescription(card.fig),/1.5 newton|1.5 centimetre/);
});

test('the spring plot supplies only raw readings, in the same cm used to compute the interval work', () => {
  const check=elasticStrainEnergy.skillCheck.find(q=>q.id==='band');
  assert.ok(check?.kind==='choice' && check.fig?.kind==='plot');
  assert.equal(check.fig.measured,true);
  assert.deepEqual(check.fig.points,[0,BAND.x1,BAND.x2].map(x=>({x:x*100,y:hookeForce(BAND.k,x)})));
  assert.match(check.fig.x.label,/cm/); assert.match(check.fig.y.label,/N/);
  const [a,b,c]=check.fig.points;
  const trapezium=(p:typeof a,q:typeof a)=>(q.x-p.x)*(q.y+p.y)/200;
  assert.equal(trapezium(b,c)/trapezium(a,b),bandAnswers.band.ratio);
  assert.doesNotMatch(check.fig.description??'',/joule|triangle|three times/);
});

test('the half-length test compares unloaded pieces under equal conditions without drawing the effects of the load', () => {
  const card=stressStrainYoung.skillCheck.find(q=>q.id==='halved');
  assert.ok(card?.kind==='choice' && card.fig?.kind==='materialSpecimen' && card.fig.view==='cut-wire');
  assert.equal(card.fig.load,LOAD); assert.match(card.prompt,/proportionality/);
  assert.match(specimenDescription(card.fig),/L over 2, with the same diameter/);
  assert.doesNotMatch(specimenDescription(card.fig),/stress|strain|extension|modulus/);
});

test('the wire end gives diameter in millimetres, not the radius or a worked area', () => {
  const card=readingMaterialGraphs.skillCheck.find(q=>q.id==='breaking');
  assert.ok(card?.kind==='build' && card.fig?.kind==='materialSpecimen' && card.fig.view==='wire-end');
  assert.equal(card.fig.diameter,BREAK.d);
  assert.match(specimenDescription(card.fig),/edge to edge through the centre, is 0.60 millimetres/);
  assert.doesNotMatch(specimenDescription(card.fig),/0.30|radius|area/);
});

test('rubber-band loading asks for work input and does not illustrate the area method before Check', () => {
  const q=elasticStrainEnergy.story.find(s=>s.id==='curve');
  assert.ok(q?.kind==='choice' && q.fig?.kind==='launcher');
  assert.match(q.prompt,/work done on/); assert.match(q.why,/need not all be returned/);
  assert.equal(q.fig.ask,'afterCheck');
  assert.match(rubberBandDescription(false),/curved.*8 newtons at 20 centimetres/);
  assert.doesNotMatch(rubberBandDescription(false),/area|shad/);
  assert.match(rubberBandDescription(true),/shaded/);
  const after=revealed(q.fig); assert.ok(after.kind==='launcher'); assert.equal(after.ask,undefined);
  assert.match(elasticStrainEnergy.card.idea,/Hookean spring/);
});
