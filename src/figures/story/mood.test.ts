import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liftMood, moodOf } from './mood.ts';
import { normalReaction as L } from '../../content/normal-reaction.ts';
import type { Fig, LiftFig } from '../../content/types.ts';

const screens = [...L.story, ...L.skillCheck];
const figOf = (id: string) => (screens.find((s) => s.id === id) as { fig?: Fig }).fig as LiftFig;

test('Bo is pressed down when the lift accelerates up, goes light when it accelerates down', () => {
  assert.equal(moodOf(1.5), 'heavy');
  assert.equal(moodOf(-1.2), 'light');
  assert.equal(moodOf(0), 'calm');
});

test('no question gives itself away through Bo’s face', () => {
  for (const id of ['hook', 'at-rest', 'slowing', 'calc', 'reading', 'free-fall']) {
    const fig = figOf(id);
    assert.equal(liftMood(fig, fig.a), 'calm', id);
  }
});

test('Bo feels the push once the sheet shows it', () => {
  const again = figOf('hook-again');
  assert.equal(liftMood(again, again.a), 'heavy');
  const slider = figOf('slider');
  assert.equal(liftMood(slider, 2), 'heavy');
  assert.equal(liftMood(slider, -2), 'light');
});
