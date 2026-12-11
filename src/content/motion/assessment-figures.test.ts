import test from 'node:test';
import assert from 'node:assert/strict';
import { vectors } from './flight.ts';
import { projectiles } from './projectile-lesson.ts';
import { velocityGraph } from './velocity.ts';
import { tripDisplacement, tripVelocity } from '../../physics/kinematics.ts';
import { triangle } from '../../physics/motion-lab.ts';
import { sizeAtRightAngles } from '../../physics/vectors.ts';
import { describeMotionGraph } from '../../figures/motion-graph-description.ts';

test('the boat diagram gives two perpendicular legs, not the constructed answer', () => {
  const screen = vectors.story.find(item => item.id === 'base');
  assert.ok(screen?.kind === 'response' && 'value' in screen.answer && screen.fig?.kind === 'vectors');
  const fig = screen.fig;
  assert.equal(fig.unit, screen.answer.unit);
  assert.deepEqual(fig.legs.map(({east,north}) => [east,north]), [[6,0],[0,8]]);
  assert.equal(sizeAtRightAngles(6,8),screen.answer.value);
  assert.equal(fig.resultant, 'omit');
  assert.equal(fig.angle, undefined);
  assert.match(fig.description ?? '', /6 km east.*8 km north/);
  assert.doesNotMatch(fig.description ?? '', /10 km|Pythagoras/);
});

test('the glider drawing measures the given angle from north, not east', () => {
  const screen = vectors.skillCheck.find(item => item.id === 'north-ref');
  assert.ok(screen?.kind === 'response' && 'value' in screen.answer && screen.fig?.kind === 'resolve');
  const fig = screen.fig;
  assert.equal(fig.unit,screen.answer.unit);
  assert.equal(fig.from,'vertical'); assert.equal(fig.ask,'x'); assert.equal(fig.answer,'unknown');
  assert.equal(triangle(fig.size,fig.angle,fig.from === 'vertical').east,screen.answer.value);
  assert.doesNotMatch([fig.header,fig.description].join(' '), /9 km|sine|sin 30/);
});

test('camera trace provides the original measurements but no shaded area or calculated range',()=>{
  const screen = projectiles.skillCheck.find(item=>item.id==='range');
  assert.ok(screen?.kind==='response' && 'value' in screen.answer && screen.fig?.kind==='graph');
  const fig=screen.fig, [line]=fig.lines;
  assert.equal(fig.y,'v'); assert.equal(fig.colors,'motion-lab');
  assert.equal(tripDisplacement(0,fig.tMax,line.trip),screen.answer.value);
  assert.equal(screen.answer.unit,'m');
  assert.equal(fig.areas,undefined); assert.equal(fig.cursor,undefined);
  const alt=describeMotionGraph(fig);
  assert.match(alt,/0 to 0.4 seconds/); assert.match(alt,/7 to 7/);
  assert.doesNotMatch([screen.prompt, fig.header, alt].join(' '), /2\.8|area|multiply/);
});

test('a higher peak return speed does not imply a larger return displacement', () => {
  const reading = velocityGraph.story.find(item => item.id === 'area-reasoning');
  assert.ok(reading?.kind === 'spotError' && reading.fig?.kind === 'graph');
  const trip = reading.fig.lines[0].trip;
  const claim = reading.lines.find(line => line.id === 'mix');
  assert.match(claim?.text ?? '', /higher peak return speed/i);
  assert.equal(claim?.wrong, true);
  assert.equal(claim?.mistake, 'K-AREA-SIGN');
  assert.ok(Math.abs(tripVelocity(6, trip)) > tripVelocity(2, trip));
  assert.equal(tripDisplacement(0, 4, trip), -tripDisplacement(4, 8, trip));
});
