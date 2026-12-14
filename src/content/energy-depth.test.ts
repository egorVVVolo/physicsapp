import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from './lessons.ts';
import { energyDisplay } from './energy-display.ts';
import * as lab from '../figures/energy-layout.ts';
import { liftFit, rampFit, slideFit } from '../physics/energy-trials.ts';

function explore(lesson: string, key: string) {
  const s = lessons[lesson].story.find(s => s.id === key);
  assert.ok(s?.kind === 'explore', lesson + '/' + key);
  return s;
}

const snap = (lo: number, hi: number, step: number) =>
  Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => +(lo + i * step).toFixed(6));
const right = (s: ReturnType<typeof explore>) => {
  const accepted = s.question.options.filter(o => o.correct);
  assert.equal(accepted.length, 1);
  assert.ok(s.question.options.filter(o => !o.correct).every(o => o.hint));
  return accepted[0];
};

test('the van bay has exactly one viable ramp tick; lowering the push limit defeats even a custom ramp', () => {
  const s = explore('work', 'ramp');
  assert.match(s.instruction, /150[  ]N/);
  assert.match(s.instruction, /3\.0[  ]m of floor/);
  assert.ok(s.fig.kind === 'ramp');
  const fig = s.fig, { m, h } = fig;
  const { min, max, step } = s.slider;
  const ticks = snap(min, max, step);
  assert.deepEqual(ticks.filter(length => rampFit(lab.rampNumbers(fig, length).F, h, length).fits), [3.2]);
  for (const length of ticks) {
    const fit = rampFit(m * h * 9.81 / length, h, length);
    assert.ok(Math.abs(fit.floor ** 2 + h ** 2 - length ** 2) < 1e-10);
    assert.equal(fit.overForce, m * 9.81 * h / length > 150);
    assert.equal(fit.overFloor, fit.floor > 3);
  }
  assert.equal(rampFit(150, h, Math.hypot(h, 3)).fits, true, 'meeting both limits exactly is allowed');
  assert.ok(m * 9.81 * h / Math.hypot(h, 3) > 140);
  assert.match(s.question.prompt, /140[  ]N/);
  assert.match(s.question.prompt, /1\.2[  ]m/);
  assert.match(right(s).label, /^No/);
  assert.doesNotMatch(s.question.right, /3\.2[  ]m.*140[  ]N.*enough/i);
});

test('equal upward components at 60° and 120° do opposite work on the same rightward trip', () => {
  const s = explore('work', 'turn-pull');
  assert.ok(s.fig.kind === 'platform');
  const { F } = s.fig.lanes[0];
  const { dist } = s.fig;
  assert.ok(Math.abs(F * Math.sin(Math.PI / 3) - F * Math.sin(2 * Math.PI / 3)) < 1e-10);
  assert.ok(Math.abs(F * dist * Math.cos(Math.PI / 3) - 40) < 1e-10);
  assert.ok(Math.abs(F * dist * Math.cos(2 * Math.PI / 3) + 40) < 1e-10);
  assert.match(s.question.prompt, /60°.*120°/);
  assert.match(right(s).label, /opposite signs/);
  assert.match(s.question.right, /\+40[  ]J.*−40[  ]J/);
});

test('the barrier mission uses the energy cap at the recorded whole speeds and transfers it to half the mass', () => {
  const s = explore('ke-gpe', 'test-track');
  assert.ok(s.fig.kind === 'kinetic');
  const { m, v } = s.fig;
  assert.equal(v, s.slider.start);
  assert.match(s.instruction, /25[  ]kJ/);
  assert.ok('energyCap' in s.fig && s.fig.energyCap === 25000, 'keep the limit on the model, not just the preceding prompt');
  const max = (mass: number) => Math.floor(Math.sqrt(2 * 25000 / mass));
  assert.equal(max(m), 11);
  assert.equal(max(m / 2), 15);
  assert.match(s.question.prompt, /200[  ]kg/);
  assert.match(right(s).label, /^15[  ]/);
  assert.match(s.question.right, /22\.5[  ]kJ.*25\.6[  ]kJ/);
});

test('the drop camera reaches equal energies after 1.00 s but by 1.05 s for either mass', () => {
  const s = explore('conservation', 'drop-bench');
  assert.ok(s.fig.kind === 'cliff');
  const { h, u } = s.fig;
  const { angle } = s.fig.stones[0];
  const first = (m: number) => snap(s.slider.min, s.slider.max, s.slider.step).find(t => {
    const e = lab.cliffProbe({ u, angle, h, m }, t);
    return e.ek >= e.ep;
  });
  assert.equal(first(1), 1.05);
  assert.equal(first(2), 1.05);
  assert.match(s.instruction, /camera|sensor/i);
  assert.match(s.question.prompt, /twice|heavier|double/i);
  assert.match(right(s).label, /same time/i);
});

test('an angled throw retains horizontal KE at the apex but a vertical throw does not', () => {
  const s = explore('conservation', 'flight');
  assert.ok(s.fig.kind === 'cliff');
  const { m, u, h } = s.fig;
  const apex = u / (Math.SQRT2 * 9.81);
  assert.ok(Math.abs(lab.cliffProbe({ m, u, h, angle: 45 }, apex).ek - 14.4) < 1e-10);
  assert.ok(lab.cliffProbe({ m, u, h, angle: 90 }, u / 9.81).ek < 1e-10);
  assert.match(right(s).label, /straight up/);
  assert.match(s.question.right, /sideways.*14\.4[  ]J/);
});

test('the chute window has real fast and slow failures, and 70 N cannot pass on this footprint', () => {
  const s = explore('conservation', 'longer');
  assert.ok(s.fig.kind === 'slide');
  const fig = s.fig, { min, max, step } = s.slider;
  assert.deepEqual(snap(min, max, step).filter(L => slideFit(lab.slideNumbers(fig, L).v).fits), snap(6.1, 6.8, 0.1));
  assert.equal(slideFit(3).fits, true);
  assert.equal(slideFit(2).fits, true);
  assert.equal(slideFit(lab.slideNumbers(fig, 6).v).state, 'Too fast');
  assert.equal(slideFit(lab.slideNumbers(fig, 7).v).state, 'Too slow');
  assert.ok(lab.slideNumbers({ ...fig, F: 70 }, max).v > 3);
  assert.match(s.question.prompt, /70[  ]N/);
  assert.match(right(s).label, /^No/);
});

test('same speed, longer trip: total work changes but work per second does not', () => {
  const s = explore('power', 'gate-pair');
  assert.ok(s.fig.kind === 'ride');
  const gate = lab.rideGate(s.fig);
  assert.equal(gate, 8);
  assert.equal(lab.gateResult(gate, 7), 'Short');
  assert.equal(lab.gateResult(gate, 8), 'At gate');
  assert.equal(lab.gateResult(gate, 9), 'Past gate');
  const faster = explore('power', 'faster');
  assert.ok(faster.fig.kind === 'ride');
  assert.equal(lab.rideGate(faster.fig), undefined, 'the second comparison has no time target');
  const d = s.fig.k * 8 ** 2;
  assert.equal(d * 8, 128);
  assert.equal(d * 16, 256);
  assert.match(s.question.prompt, /16[  ]m/);
  assert.match(right(s).label, /Twice the work, same power/);
  assert.match(s.question.right, /256[  ]J.*128[  ]W/);
});

test('a same-distance ride costs four times the energy, not eight times like the instantaneous rate', () => {
  const s = explore('power', 'faster');
  assert.ok(s.fig.kind === 'ride');
  const { k } = s.fig;
  const work = (v: number) => k * v ** 2 * 24;
  assert.equal(work(12) / work(6), 4);
  assert.equal((work(12) / (24 / 12)) / (work(6) / (24 / 6)), 8);
  assert.match(s.question.prompt, /24[  ]m/);
  assert.match(right(s).label, /four times/i);
  assert.match(s.question.right, /distance.*eight times/i);
});

test('the 18 s lift window closes between 180 kg and 190 kg; its capacity follows the useful power', () => {
  const s = explore('power', 'heavier');
  assert.ok(s.fig.kind === 'winch');
  const fig = s.fig, { min, max, step } = s.slider;
  const time = (m: number) => fig.t * m / fig.m;
  assert.equal(snap(min, max, step).filter(m => liftFit(time(m)).fits).at(-1), 180);
  assert.equal(liftFit(18 + 1e-12).fits, true, 'only a numerical tie counts');
  assert.equal(liftFit(18.001).fits, false);
  assert.match(s.question.prompt, /half.*power|power.*half/i);
  assert.match(s.instruction, /8[  ]m/);
  assert.match(s.question.prompt, /heaviest|maximum/i, '45 kg also makes the deadline, but is not the maximum');
  assert.match(s.question.options.find(o => o.id === 'quarter')!.hint!, /9[  ]s|early|time left/i);
  assert.equal(time(90) * 2, 18);
  assert.match(right(s).label, /90[  ]kg/);
});

test('the projected pre-answer figures still withhold the result on checked estimates and builds', () => {
  for (const [id, key, kind] of [
    ['work', 'ramp-error', 'ramp'], ['ke-gpe', 'hook-again', 'kinetic'],
    ['conservation', 'hook-again', 'cliff'], ['power', 'hook-again', 'ride'],
  ]) {
    const s = energyDisplay(id, lessons[id].story.find(s => s.id === key)!);
    assert.ok('fig' in s && s.fig?.kind === kind);
    assert.ok((Object.values(s.fig) as unknown[]).includes('afterCheck'));
    assert.equal((Object.values(s.fig) as unknown[]).includes('shown'), false);
  }
});
