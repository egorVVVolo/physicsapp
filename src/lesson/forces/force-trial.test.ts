import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../../content/lessons.ts';
import { forceTrial } from './force-trial.ts';

function trial(id: string, key: string, value: number) {
  const screen = lessons[id].story.find(s => s.id === key);
  assert.ok(screen && screen.kind === 'explore');
  const t = forceTrial(screen, value);
  assert.ok(t);
  return t;
}

test('the rope trial remembers the actual floor load, then tests an intermediate angle', () => {
  const t = trial('free-body', 'steeper', 30);
  assert.match(t.prompt, /332\sN/);
  assert.match(trial('free-body', 'steeper', 60).prompt, /288\sN/);
  const [a, b] = t.cases;
  assert.equal(a.shot.kind === 'rig' && a.shot.live, 45);
  assert.equal(b.shot.kind === 'rig' && b.shot.live, 60);
  assert.match(a.reason, /308\sN/);
  assert.match(a.reason, /85\sN/);
  assert.match(b.reason, /60\sN/);
});

test('balanced pulls preserve either launch speed on one clock and ruler', () => {
  const t = trial('f-ma', 'pull', 150);
  assert.match(t.prompt, /1\.25\sm\/s²/);
  assert.match(trial('f-ma', 'pull', 100).prompt, /0\sm\/s²/);
  for (const [i, c] of t.cases.entries()) {
    assert.ok(c.shot.kind === 'track');
    const { points, limit } = c.shot;
    assert.equal(limit, 3);
    points.forEach((s, j) => assert.ok(Math.abs(s - j * 0.3 * (i + 1)) < 1e-10));
  }
});

test('compare hanger runs before either lands; twice the driving force gives 1.5 times the distance', () => {
  const t = trial('f-ma', 'coast', 0.2);
  assert.match(t.prompt, /1\.96\sm\/s²/);
  assert.match(t.prompt, /0\.20\skg/);
  const [a, b] = t.cases;
  assert.ok(a.shot.kind === 'track' && b.shot.kind === 'track');
  assert.equal(a.shot.limit, b.shot.limit);
  assert.ok(a.shot.object === 'trolley' && b.shot.object === 'trolley');
  // The weight outside the system doubles. The pull exerted by the
  // string on the trolley alone rises by only 50%.
  assert.ok(Math.abs(a.shot.tension - 0.8 * 3.27) < 1e-10);
  assert.ok(Math.abs(b.shot.tension - 1.5 * a.shot.tension) < 1e-10);
  assert.match(a.reason, /3\.92\sN/);
  assert.match(b.reason, /7\.85\sN/);
  assert.match(t.right!, /0\.40 to 0\.80\skg: tension.*50%/i);
  assert.equal(a.shot.acceleration.toFixed(2), '3.27');
  assert.equal(b.shot.acceleration.toFixed(2), '4.91');
  assert.ok(Math.abs(a.shot.points.at(-1)! - 0.2616) < 1e-10);
  assert.ok(Math.abs(b.shot.points.at(-1)! - 0.3924) < 1e-10);
  assert.match(b.reason, /1\.60\skg/);
});

test('opposite lift velocities share a reading; reversing acceleration changes both scales', () => {
  assert.match(trial('normal-reaction', 'slider', 0).prompt, /60\.0\skg/);
  const t = trial('normal-reaction', 'slider', 2);
  assert.match(t.prompt, /72\.2\skg/);
  const [up, down] = t.cases;
  assert.equal(up.shot.kind === 'rig' && up.shot.live, 2);
  assert.equal(down.shot.kind === 'rig' && down.shot.live, -2);
  assert.match(down.reason, /47\.8\skg/);
});

test('same one-second interval, same speed axis: faster fall, smaller gain', () => {
  const [a, b] = trial('terminal-velocity', 'speeding', 1).cases;
  assert.ok(a.shot.kind === 'gain' && b.shot.kind === 'gain');
  assert.equal(a.shot.limit, b.shot.limit);
  assert.ok(b.shot.start > a.shot.end);
  assert.equal((a.shot.end - a.shot.start).toFixed(1), '9.7');
  assert.equal((b.shot.end - b.shot.start).toFixed(1), '0.1');
});

test('the three photos follow the opening canopy; falling speed is not an upward displacement', () => {
  const t = trial('terminal-velocity', 'opening-run', 15);
  assert.notEqual(t.prompt, trial('terminal-velocity', 'opening-run', 15.5).prompt);
  const [a, b] = t.cases;
  assert.ok(a.shot.kind === 'photos' && b.shot.kind === 'photos');
  assert.deepEqual(a.shot.positions, b.shot.positions);
  const [x, y, z] = a.shot.positions;
  assert.deepEqual([Math.round(y - x), Math.round(z - y)], [22, 14]);
});

test('other sections still use their own exploration flows, even if an id matches', () => {
  for (const lesson of Object.values(lessons)) {
    if (['free-body', 'f-ma', 'normal-reaction', 'terminal-velocity'].includes(lesson.id)) continue;
    for (const s of lesson.story) if (s.kind === 'explore') assert.equal(forceTrial(s, s.slider.min), undefined);
  }
});

test('the trial action keeps each number and unit together when enlarged controls wrap', () => {
  for (const t of [trial('f-ma', 'coast', 0.4), trial('f-ma', 'pull', 100), trial('normal-reaction', 'slider', 2)]) {
    assert.match(t.action, /\d\u00a0(?:kg|m\/s)/u);
  }
});

// An observed setting must never masquerade as the untested heavier hanger.
test('the hanger lab keeps the measured run distinct from the transfer and original landing', async () => {
  const { learnerScreen } = await import('../../content/learner-screen.ts');
  const t = trial('f-ma', 'coast', .4);
  assert.match(t.prompt, /Measured: 0\.40\skg, 3\.27\sm\/s²/);
  assert.match(t.prompt, /Predict.*0\.80\skg/);
  assert.doesNotMatch(t.prompt + t.instruction, /4\.9[01]|50%/);
  const lesson = lessons['f-ma'];
  const original = lesson.story.find(s => s.id === 'slack')!;
  const next = learnerScreen(lesson.id, original);
  assert.ok(next.kind === 'order');
  assert.match(next.prompt, /0\.20\skg/);
  assert.match(next.why, /0\.20\skg.*1\.40\sm\/s/);
  assert.deepEqual(next.steps.map(s => s.id), ['lands', 'nothing', 'zero', 'steady']);
});
