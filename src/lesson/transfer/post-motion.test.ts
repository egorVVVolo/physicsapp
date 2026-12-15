import assert from 'node:assert/strict';
import test from 'node:test';
import { course } from '../../content/course.ts';
import { lessons } from '../../content/lessons.ts';
import { checkForPart, quickChecks } from '../../me/quickChecks.ts';
import { entriesOf } from '../../session/breakdown.ts';
import { verdictCopy } from '../../ui/verdict-copy.ts';
import { postMotionChecks } from './post-motion.ts';

test('40 local examples target 41 exact final parts, without changing Me or reusing its public IDs', () => {
  const sources = postMotionChecks.flatMap(q => q.sources);
  const local = new Set(sources);
  const ids = course.levels.filter(level => level.id !== 'motion')
    .flatMap(level => level.lessons.filter(row => row.ready).map(row => row.id));
  const parts = ids.flatMap(id => entriesOf(lessons[id])
    .filter(part => part.phase === 'check').map(part => id + '/' + part.id));
  assert.equal(parts.length, 90);
  assert.equal(postMotionChecks.length, 40);
  assert.equal(sources.length, 41);
  assert.equal(local.size, sources.length);
  assert.ok(sources.every(key => parts.includes(key)));
  assert.equal(parts.filter(key => !checkForPart(key)).length, 25);
  assert.deepEqual(parts.filter(key => !checkForPart(key) && !local.has(key)), []);
  assert.equal(parts.filter(key => !local.has(key) && checkForPart(key)).length, 49);
  const bank = [...quickChecks, ...postMotionChecks];
  assert.equal(new Set(bank.map(q => q.id)).size, bank.length);
  assert.equal(new Set(bank.map(q => q.prompt)).size, bank.length);
});

test('each ungraded check has a non-revealing retry and a separate explanation', () => {
  for (const q of postMotionChecks) {
    const answer = q.options[q.correct];
    assert.ok(q.action && q.prompt && q.hint && q.why && answer, q.id);
    assert.ok(q.action.length <= 35 && q.prompt.length <= 145 && q.hint.length <= 99, q.id);
    assert.equal(new Set(q.options).size, 3, q.id);
    for (const text of [q.action, q.prompt, q.hint]) assert.ok(!text.includes(answer), q.id);
    const retry = verdictCopy({ tone: 'bad', title: 'Not quite', text: q.hint }, 'retry');
    assert.deepEqual(retry, { summary: q.hint, detail: '' });
    const copy = verdictCopy({ tone: 'ok', title: 'Correct', why: q.why }, 'settled');
    assert.ok(copy.summary && copy.detail && copy.summary !== copy.detail, q.id);
  }
});

// Check the selected label, not a letter or an index. Work independently from
// the prompt data, with each source key kept next to the operation it tests.
test('the 41 source decisions resolve to the right quantity, sign, units or explanation', () => {
  const expected: Record<string, string> = {
    'free-body/table': 'Wire pulling the lamp up',
    'free-body/ladder-card.b': 120 / (2 * 2) + ' N',
    'f-ma/puck': 'It is zero',
    'f-ma/book-graph': 'Rises to zero, then stays',
    'normal-reaction/down-slow': 5 * (10 + 2) + ' N',
    'normal-reaction/free-fall': 'Weight 8 N, support 0 N',
    'terminal-velocity/tuck': 'Rises, then levels off',
    'terminal-velocity/down': 'It slows towards 4 m/s',
    'terminal-velocity/cyclist': 3 * Math.sqrt(32 / 8) + ' m/s',
    'momentum/tennis': '+' + 0.5 * (2 - (-6)) + ' kg m/s',
    'collisions/wagons': 2 * 6 / (2 + 4) + ' m/s',
    'collisions/gliders': '+' + (8 - 3 - 1) / 2 + ' m/s',
    'collisions/falling': 'No, the pull is external',
    'moments/pedal': 40 * 0.2 + ' N m',
    'moments/slide': 'Same size and turn',
    'moments/bolt.a': (4 / (20 * Math.sin(Math.PI / 6))).toFixed(2) + ' m',
    'moments/bolt.b': (0.20 * 2).toFixed(2) + ' m',
    'balance/moment-about': 'West',
    'balance/any': 8 + 10 + ' N m',
    'balance/trestles.a': (20 * 2 + 60 * 1) / 4 + ' N',
    'work/mower': 8 * 3 + ' J',
    'ke-gpe/half-speed': 0.5 * 3 ** 2 + ' times as much',
    'conservation/coaster': Math.sqrt(2 * (100 - 36) / 2) + ' m/s',
    'conservation/ramps': 'Twice as long',
    'conservation/skater': 10 ** 2 / (2 * 10) + ' m',
    'power/lift-power': 40 * 2 + ' W',
    'power/max-eff': 'Falls by ' + (100 - 80) + ' J',
    'density-upthrust/balloon': 2 * 8 + ' N',
    'density-upthrust/river': 6 / 2 + ' litres, same upthrust',
    'density-upthrust/forces': 12 - 5 + ' N',
    'viscosity/stokes-sort': 'A tiny sphere creeping in oil',
    'viscosity/castor': 'Four times the true value',
    'viscosity/fall-method.b': 12 - 3 + ' mN',
    'hooke/pair-error': (4 - 2) / ((16 - 12) / 100) + ' N/m',
    'young/extension': (200 / 2) / 100000 * 1000 + ' mm',
    'young/elastic-why': 'The initial straight part',
    'material-graphs/unloading': (0.008 - 0.005).toFixed(3),
    'material-graphs/breaking': 30 * 2 ** 2 + ' N',
    'material-graphs/copper-wire.a': (200 / 100000).toFixed(3),
    'strain-energy/stretch': (200 * 10 ** 2 / (2 * 100 ** 2)) + ' J',
    'strain-energy/band': (6 / 2) ** 2 - 1 + ' J',
  };
  const actual = Object.fromEntries(postMotionChecks.flatMap(q => q.sources.map(key => [key, q.options[q.correct]])));
  assert.deepEqual(actual, expected);
});
