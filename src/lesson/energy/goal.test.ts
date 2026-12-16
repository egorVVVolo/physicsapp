import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../../content/lessons.ts';
import { learnerScreen } from '../../content/learner-screen.ts';
import { gateResult, rideGate, slideNumbers } from '../../figures/energy-layout.ts';
import { chuteWindow, slideFit } from '../../physics/energy-trials.ts';
import { energyGoal, canCommitEnergyGoal } from './goal.ts';

const explorer = (lessonId: string, id: string) => {
  const raw = lessons[lessonId].story.find(s => s.id === id);
  assert.ok(raw);
  const screen = learnerScreen(lessonId, raw);
  assert.equal(screen.kind, 'explore');
  if (screen.kind !== 'explore') throw Error('Expected experiment');
  return screen;
};
const slide = explorer('conservation', 'longer');
const ride = explorer('power', 'gate-pair');

test('only the two authored apparatuses require a measured result before their question', () => {
  const gated = Object.values(lessons).flatMap(lesson => lesson.story.flatMap(screen =>
    screen.kind === 'explore' && energyGoal(lesson.id, screen, screen.slider.min) ? [lesson.id + '/' + screen.id] : []));
  assert.deepEqual(gated.sort(), ['conservation/longer', 'power/gate-pair']);
  assert.equal(energyGoal('another-lesson', slide, 6.4), undefined);
  assert.equal(energyGoal('conservation', { ...slide, fig: ride.fig }, 6.4), undefined);
  assert.equal(energyGoal('power', { ...ride, fig: { kind: 'ride', k: 0.25, v: 4, perSecond: true } }, 8), undefined);
  assert.equal(energyGoal('power', { ...ride, fig: { ...ride.fig, perSecond: undefined } } as typeof ride, 8), undefined);
});

test('each slide tick agrees with the unrounded instrument; neither fast nor slow is success', () => {
  assert.equal(slide.fig.kind, 'slide');
  if (slide.fig.kind !== 'slide') throw Error('Expected slide');
  const outcomes = [];
  for (let tenths = 10 * slide.slider.min; tenths <= 10 * slide.slider.max; tenths++) {
    const length = tenths / 10;
    const goal = energyGoal('conservation', slide, length);
    const { v: speed, ep } = slideNumbers(slide.fig, length);
    const fit = slideFit(speed);
    assert.deepEqual(goal, { kind: 'slide', reading: speed, min: chuteWindow.min,
      max: chuteWindow.max, status: fit.state, fits: fit.fits,
      evidence: { kind: 'slide', mass: slide.fig.m, initialEnergy: ep, exitSpeed: speed } });
    if (canCommitEnergyGoal(goal, false)) outcomes.push(length);
  }
  assert.deepEqual(outcomes, [6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8]);
  for (const [speed, status, expected] of [[3, 'In range', true], [2, 'In range', true],
    [3.0001, 'Too fast', false], [1.9999, 'Too slow', false]] as const) {
    // Solve L from ½mv² = mgh − FL; test physical bounds, not rounded speed.
    const length = (slide.fig.m * 9.81 * slide.fig.h - 0.5 * slide.fig.m * speed ** 2) / slide.fig.F;
    const goal = energyGoal('conservation', slide, length);
    assert.equal(goal?.status, status);
    assert.equal(canCommitEnergyGoal(goal, true), expected);
  }
});

test('the Power question needs the completed one-second run for the current gate setting', () => {
  assert.equal(ride.fig.kind, 'ride');
  if (ride.fig.kind !== 'ride') throw Error('Expected ride');
  const distance = rideGate(ride.fig);
  assert.equal(distance, 8);
  for (let speed = ride.slider.min; speed <= ride.slider.max; speed++) {
    const status = gateResult(distance, speed);
    const goal = energyGoal('power', ride, speed);
    assert.deepEqual(goal, { kind: 'gate', reading: speed, distance, seconds: 1, status, fits: speed === distance,
      evidence: { kind: 'gate', distance: speed, seconds: 1, drag: ride.fig.k * speed ** 2 } });
    assert.equal(canCommitEnergyGoal(goal, false), false, 'a pending or paused run is not evidence');
    assert.equal(canCommitEnergyGoal(goal, true), speed === distance);
  }
  assert.equal(canCommitEnergyGoal(energyGoal('power', ride, 8.001), true), false);
  assert.equal(canCommitEnergyGoal(undefined, true), false);
});
