import test from 'node:test';
import assert from 'node:assert/strict';
import { projectiles } from './motion/projectile-lesson.ts';
import { complementaryFlights, shelfExperiment, trayTransfer } from '../physics/projectile-lesson.ts';
import { itemsOf, parseProgress, startState } from '../session/logic.ts';

const clean = (text: string) => text.replace(/\s/g, ' ');

test('the opening predicts before explaining, then derives a shared second from one set of vertical conditions', () => {
  const opening = projectiles.story[0];
  assert.ok(opening.kind === 'lab' && opening.experiment === 'bench');
  assert.match(opening.body, /same shelf.*same instant/);
  assert.doesNotMatch(opening.body, /land together|land at the same time|0\.50 s/);
  const worked = projectiles.story[1];
  assert.ok(worked.kind === 'text');
  assert.equal(worked.body.length, 2);
  assert.match(clean(worked.body[0]), /uᵧ = 0.*Δy = uᵧt − ½gt²/);
  assert.ok(clean(worked.body[0]).includes(shelfExperiment.landingTime.toFixed(2) + ' s'));
  assert.ok(clean(worked.body[1]).includes(shelfExperiment.range.toFixed(1) + ' m'));
});

test('level and lower surfaces distinguish the launch root from the pre-launch root', () => {
  const change = projectiles.story.find(screen => screen.id === 'turn');
  assert.ok(change?.kind === 'choice');
  assert.match(change.why, /below launch.*Δy = −h rather than Δy = 0/);
  assert.doesNotMatch(change.why, /root|√/); // the full derivation is available on the diagram afterwards
  assert.ok(complementaryFlights(0).shallow.otherRoot === 0);
  assert.ok(complementaryFlights(4).shallow.otherRoot < 0);
  const train = projectiles.story.at(-1);
  assert.ok(train?.kind === 'challenge');
  assert.match(train.prompt, /relative to the carriage.*distance in metres/i);
  assert.match(clean(train.solution), /^0 m/);
});

test('tray transfer has two requested measurements and never inherits shelf credit', () => {
  const tray = projectiles.skillCheck.at(-1);
  assert.ok(tray?.kind === 'response' && 'criterion' in tray.answer);
  assert.equal(tray.id, 'tray-transfer');
  assert.match(tray.prompt, /time to reach tray height and the horizontal distance/);
  assert.match(tray.prompt, /Keep the unrounded time for the distance calculation/);
  assert.match(tray.prompt, /both final values to 3 significant figures/);
  assert.match(clean(tray.prompt), /0\.800 m.*0\.250 m.*0\.76 m.*0\.86 m/);
  assert.ok(clean(tray.why).includes(trayTransfer.landingTime.toFixed(3) + ' s'));
  assert.ok(clean(tray.why).includes(trayTransfer.range.toFixed(3) + ' m'));
  assert.match(tray.why, /ball reaches the tray/);
  assert.deepEqual(projectiles.story.map(screen => screen.id), ['pair', 'components', 'base', 'level', 'turn', 'ledge', 'challenge']);
  assert.deepEqual(projectiles.skillCheck.map(screen => screen.id), ['time', 'range', 'shelf', 'tray-transfer']);
  const old = { v: 2, lessonId: 'one-clock', state: {
    ...startState, index: 10, picks: { shelf: 'The vertical motion is the same.' }, outcomes: { shelf: 'independent' },
  } };
  const migrated = parseProgress(JSON.stringify(old), projectiles);
  assert.equal(migrated?.state.index, 10);
  assert.equal(migrated?.state.outcomes.shelf, 'independent');
  assert.equal(migrated?.state.outcomes['tray-transfer'], undefined);
  const originalItem = itemsOf(projectiles)[10];
  assert.ok(originalItem.kind === 'screen' && originalItem.screen.id === 'shelf');
});

test('the worked shelf example does not give the flight-time assessment answer', () => {
  const assessment = projectiles.skillCheck.find(screen => screen.id === 'time');
  assert.ok(assessment?.kind === 'response' && 'value' in assessment.answer);
  assert.notEqual(shelfExperiment.landingTime, assessment.answer.value);
});
