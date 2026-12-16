import assert from 'node:assert/strict';
import test from 'node:test';
import { course } from '../content/course.ts';
import { searchLessons } from './lessonSearch.ts';

const find = (query: string) => searchLessons(query, new Set(), new Set()).map(l => l.id);

test('all available lesson titles and topics are findable, including previews', () => {
  for (const topic of course.levels) {
    for (const { id, title, ready } of topic.lessons) {
      if (!ready) continue;
      assert.equal(find(title)[0], id);
      assert.ok(find(topic.title).includes(id));
    }
  }
});

test('common classroom names, abbreviated words and punctuation lead to the right map stop', () => {
  for (const [q, id] of Object.entries({
    '  PoSition–Time  graphs  ': 'position-graph', 'v–t': 'velocity-graph', 'F = ma': 'f-ma',
    proj: 'one-clock', 'Young’s modulus': 'young', 'HOOKE’S LAW': 'hooke',
    suvat: 'constant-acceleration', 'work': 'work', 'terminal vel': 'terminal-velocity',
    'momentum': 'momentum', 'drag fluid': 'viscosity',
  })) assert.equal(find(q)[0], id, q);
  assert.deepEqual(find('velocity graph'), ['velocity-graph']);
  assert.deepEqual(find('v–t'), ['velocity-graph']);
  assert.deepEqual(find('average s'), ['average-speed']);
  assert.deepEqual(find('motion'), course.levels[0].lessons.map(l => l.id));
  for (const q of ['', '   ', '?!', 'missing', 'graphs momentum']) assert.deepEqual(find(q), []);
});

test('search reflects existing gates, restores and replays without changing any progress', () => {
  const done = new Set(['viscosity', 'balance']);
  const drafts = new Set(['terminal-velocity', 'viscosity']);
  const result = (query: string) => searchLessons(query, done, drafts)[0];
  assert.equal(result('terminal').status, 'Forces · In progress');
  assert.equal(result('viscosity').status, 'Fluids · In progress');
  assert.equal(result('balance').status, 'Momentum and moments · Complete');
  assert.equal(result('drag fluid').unlockBy, '');
  assert.equal(result('density').unlockBy, 'Motion');
  assert.deepEqual([...done], ['viscosity', 'balance']);
  assert.deepEqual([...drafts], ['terminal-velocity', 'viscosity']);
});
