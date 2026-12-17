import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../../content/lessons.ts';
import { learnerScreen } from '../../content/learner-screen.ts';
import { type ExploreScreen } from '../../content/types.ts';
import { comparison, evidence, flashWorking, pullObservation, reading } from './comparison.ts';

const starter = (id: string, experiment?: string) => {
  const story = lessons[id].story;
  const step = learnerScreen(id, experiment ? story.find(s => s.id === experiment)! : story[2]);
  assert.ok(step.kind === 'explore');
  const instrument = comparison(step);
  assert.ok(instrument);
  return instrument;
};
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, a + ' versus ' + b);

test('only the seven Energy predictions with controlled comparisons open a second rig', () => {
  const all = Object.values(lessons).flatMap(l => l.story.filter(
    (x): x is ExploreScreen => x.kind === 'explore' && !!comparison(x)));
  assert.deepEqual(all.map(s => s.id).sort(), ['drop-bench', 'gate-pair', 'heavier', 'longer', 'ramp', 'test-track', 'turn-pull']);
  assert.ok(all.every(s => comparison({ ...s, id: 'other' }) === undefined));
});

test('the 140 N ramp has no loophole between slider ticks, even at the exact floor boundary', () => {
  const rig = starter('work', 'ramp');
  assert.ok(rig.kind === 'ramp');
  assert.match(rig.observe, /ramp length.*3 m of floor/i);
  const [short, boundary, long] = rig.stops.map((_, i) => {
    const r = evidence(rig, i);
    assert.ok(r.kind === 'ramp');
    near(r.push * r.length, 40 * 9.81 * 1.2);
    near(r.floor ** 2 + 1.2 ** 2, r.length ** 2);
    assert.equal(r.maxPush, 140);
    return r;
  });
  assert.ok(short.floor < 3 && short.push > boundary.push);
  near(boundary.floor, 3);
  assert.ok(boundary.push > 140);
  assert.ok(long.floor > 3 && long.push < 140);
  assert.match(reading(rig, 4), /4\.0 m.*118 N.*3\.82 m/);
});

test('compare both surfaces over the same length, without changing the learner’s slide', () => {
  const rig = starter('conservation', 'longer');
  assert.ok(rig.kind === 'slide');
  const samples = rig.stops.map((_, i) => {
    const r = evidence(rig, i);
    assert.ok(r.kind === 'slide');
    near(0.5 * 25 * r.original ** 2 + 82.625 * r.length, 613.125);
    near(0.5 * 25 * r.slick ** 2 + 70 * r.length, 613.125);
    assert.ok(r.slick > r.original);
    return r;
  });
  assert.ok(samples[1].original > 2 && samples[1].original < 3);
  assert.equal(samples[2].length, 7);
  assert.ok(samples[2].slick > 3 && samples[2].slick < 3.2);
  assert.match(reading(rig, 5), /5\.0 m.*4\.00 m\/s/);
});

test('the 18-second freeze distinguishes arrival, spare time and an unfinished lift', () => {
  const rig = starter('power', 'heavier');
  assert.ok(rig.kind === 'winch');
  const samples = rig.stops.map((_, i) => {
    const r = evidence(rig, i);
    assert.ok(r.kind === 'winch');
    near(r.full.time * 2, r.half.time);
    near(r.half.rise * 9.81 * r.mass, r.half.end * 392.4);
    near(r.full.rise, 8);
    return r;
  });
  assert.deepEqual(samples.map(r => [r.mass, Math.round(r.half.end), Math.round(r.half.rise)]),
    [[45, 9, 8], [90, 18, 8], [180, 18, 4]]);
  assert.match(reading(rig, 240), /240 kg.*6\.0 m.*18 s/);
  assert.match(reading(rig, 100), /100 kg.*10\.0 s/);
});

test('hold both ropes fixed: a vertical displacement uses the component neither floor reading used', () => {
  const rig = starter('work');
  const samples = rig.stops.map((_, i) => evidence(rig, i));
  assert.equal(samples.length, 3);
  const reference = samples[rig.start];
  assert.ok(reference.kind === 'pull');
  near(reference.left, 40);
  near(reference.right, -40);
  const up = samples.find(s => s.kind === 'pull' && s.bearing === 90);
  assert.ok(up?.kind === 'pull');
  near(up.left, 40 * Math.sqrt(3));
  near(up.right, up.left);
  const reversed = samples.find(s => s.kind === 'pull' && s.bearing === 180);
  assert.ok(reversed?.kind === 'pull');
  near(reversed.left, -40);
  near(reversed.right, 40);
  assert.match(reading(rig, 90), /0 J/);
  assert.match(reading(rig, 180), /−80 J/);
});

test('same whole speed in each lane: halving mass halves energy, not speed at the limit', () => {
  const rig = starter('ke-gpe');
  const observations = rig.stops.map((_, i) => evidence(rig, i));
  const values = observations.map(s => {
    assert.ok(s.kind === 'barrier');
    assert.equal(s.cap, 25000);
    assert.equal(s.heavy, 2 * s.light);
    return [s.speed,s.heavy,s.light];
  });
  assert.deepEqual(values, [[11,24200,12100],[15,45000,22500],[16,51200,25600]]);
  assert.equal(values[rig.start][0], 15);
  assert.match(reading(rig, 12), /28.8 kJ/);
});

test('a shared shutter measures potential and kinetic energy independently at the exact crossing', () => {
  const rig = starter('conservation');
  for (const [i] of rig.stops.entries()) {
    const s = evidence(rig, i);
    assert.ok(s.kind === 'drop');
    near(s.height, 10 - 9.81 * s.time ** 2 / 2);
    near(s.height, [6, 5, 4][i]);
    // The rounded first reading must not contradict a factor of two.
    for (const store of ['kinetic', 'potential'] as const) {
      assert.equal(Math.round(s.heavy[store]), 2 * Math.round(s.light[store]));
    }
    assert.match(flashWorking(s), /49\.05 J.*98\.1 J/);
    near(s.light.kinetic + s.light.potential, 98.1);
    near(s.heavy.kinetic, 2 * s.light.kinetic);
    near(s.heavy.potential, 2 * s.light.potential);
    if (i === rig.start) {
      near(s.height, 5);
      near(s.light.kinetic, 49.05);
      near(s.heavy.potential, 98.1);
    } else assert.equal(s.heavy.kinetic < s.heavy.potential, i < rig.start);
  }
  assert.match(reading(rig, 1), /before/);
  assert.match(reading(rig, 1.05), /after/);
});

test('hold steady speed per trial: two legs have different work but identical power', () => {
  const rig = starter('power');
  const powers = rig.stops.map((_, i) => {
    const s = evidence(rig, i);
    assert.ok(s.kind === 'gates');
    assert.equal(s.far.work, 2 * s.near.work);
    assert.equal(s.far.time, 2 * s.near.time);
    assert.equal(s.near.work / s.near.time, s.power);
    assert.equal(s.far.work / s.far.time, s.power);
    if (i === rig.start) assert.deepEqual([s.speed,s.drag,s.near.work,s.far.work], [8,16,128,256]);
    return s.power;
  });
  assert.deepEqual(powers, [2,16,128]);
  assert.match(reading(rig, 12), /36 N/);
});

test('every incorrect prediction can be investigated without being graded or naming the answer', () => {
  for (const id of ['work', 'ke-gpe', 'conservation', 'power']) {
    for (const raw of lessons[id].story) {
      if (raw.kind !== 'explore') continue;
      const step = learnerScreen(id, raw);
      const rig = comparison(step);
      if (!rig) continue;
      const correct = step.question.options.find(option => option.correct)!;
      assert.equal(rig.observe.includes(correct.label), false);
      assert.ok(rig.action.length <= 14);
      assert.ok(rig.stops[rig.inspect]);
      assert.equal(rig.stops.length, 3);
      assert.equal(new Set(rig.stops).size, 3);
      if (rig.kind === 'barrier' || rig.kind === 'drop') assert.notEqual(rig.inspect, rig.start);
    }
  }
});

test('The wrong-answer pull trial directs attention to its actual selected direction', () => {
  const rig = starter('work');
  const results = rig.stops.map((_, i) => {
    const sample = evidence(rig, i);
    assert.ok(sample.kind === 'pull');
    return pullObservation(sample.bearing);
  });
  assert.match(results[rig.inspect], /rightward/);
  assert.match(results[0], /reversing/);
  assert.match(results[1], /upward/);
  assert.equal(new Set(results).size, 3);
});
