import { test } from 'node:test';
import assert from 'node:assert/strict';
import { momentumLesson } from '../../content/momentum.ts';
import { collisions } from '../../content/collisions.ts';
import type { ExploreScreen } from '../../content/types.ts';
import { bothReboundsObserved, noReboundObservations, observeRebound, reboundEndpointTarget } from './rebound-observations.ts';

const bounce = momentumLesson.story.find(screen => screen.id === 'bounce') as ExploreScreen;
const target = reboundEndpointTarget(momentumLesson.id, bounce)!;

test('only the authored wall comparison opts in; same IDs elsewhere keep their existing behavior', () => {
  assert.deepEqual(target, { stop: 0, rebound: 1.5 });
  assert.equal(reboundEndpointTarget('collisions', bounce), undefined);
  assert.equal(reboundEndpointTarget('momentum', { ...bounce, id: 'hook-again' }), undefined);
  assert.equal(reboundEndpointTarget('momentum', { ...bounce, slider: { ...bounce.slider, max: 1.4 } }), undefined);
  for (const screen of [...momentumLesson.story, ...collisions.story]) {
    if (screen.kind === 'explore' && screen !== bounce) {
      assert.equal(reboundEndpointTarget('momentum', screen), undefined);
    }
  }
});

test('the initial default and partial, close, or invalid slider values are not observations', () => {
  assert.equal(bounce.slider.start, target.stop);
  assert.equal(bothReboundsObserved(noReboundObservations), false);
  for (const value of [0.1, 0.9, 1, 1.4, 1.49, 1.499999999, -0.01, 1.51, NaN, Infinity, -Infinity]) {
    assert.equal(observeRebound(noReboundObservations, target, value), noReboundObservations);
  }
});

test('each deliberate endpoint counts once, either order, and intermediate inspection keeps the observations', () => {
  for (const first of ['stop', 'rebound'] as const) {
    const second = first === 'stop' ? 'rebound' : 'stop';
    const one = observeRebound(noReboundObservations, target, target[first]);
    assert.deepEqual(one, { stop: first === 'stop', rebound: first === 'rebound' });
    assert.equal(observeRebound(one, target, target[first]), one);
    assert.equal(bothReboundsObserved(one), false);
    assert.equal(observeRebound(one, target, 0.1), one);
    const both = observeRebound(one, target, target[second]);
    assert.deepEqual(both, { stop: true, rebound: true });
    assert.equal(bothReboundsObserved(both), true);
    assert.equal(observeRebound(both, target, 1.4), both);
  }
  assert.deepEqual(noReboundObservations, { stop: false, rebound: false }, 'fresh station must start unobserved');
});
