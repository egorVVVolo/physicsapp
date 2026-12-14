import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from './lessons.ts';
import { energyDisplay } from './energy-display.ts';
import { questionIds } from './types.ts';
import { bankOf, examCardsOf } from '../practice/bank.ts';
import { itemsOf, parseProgress, startState } from '../session/logic.ts';
import { checkMeasurement, responseMissCue } from '../session/measurement.ts';
import { describeEnergyTask } from '../figures/energy-task.ts';

// Unversioned mobile and Practice checkpoints from 4a42c26, before the studio insertions.
const legacy = {
  'work': 'intro hook mover work angle which handle ramp ramp-error hook-again energy transfer check-intro mower work-sort joule stairs',
  'ke-gpe': 'intro hook ke10 kinetic why-square ek-graph gpe car-park crane van square ratio hook-again check-intro cricket braking half-speed serve',
  'conservation': 'intro hook drop conserve flight losses stores slide longer start-speed sea-speed hook-again forgot check-intro coaster skater ramps freewheel',
  'power': 'intro hook per-second power fv faster efficiency winch efficient heavier why-cube p-graph at-12 hook-again check-intro car max-eff lift-power crane energy-ledger',
};
const issued: Record<string, string> = {
  'work/mover': '921:1cg55ta',
  'work/which': '1068:1bxslgl',
  'work/hook-again': '1520:1ljhyue',
  'work/transfer': '850:1yqdtjl',
  'work/mower': '784:zpcvru',
  'work/work-sort': '1003:20ajy5',
  'work/joule': '363:1rm0ecl',
  'ke-gpe/ke10': '596:xkybv0',
  'ke-gpe/why-square': '620:1k9s8sz',
  'ke-gpe/ek-graph': '2314:q8jdzt',
  'ke-gpe/car-park': '853:y7i8zg',
  'ke-gpe/van': '722:1l24ia6',
  'ke-gpe/hook-again': '1392:1i0ug8m',
  'ke-gpe/cricket': '867:1h9yrm1',
  'ke-gpe/braking': '765:19mef28',
  'ke-gpe/half-speed': '539:pshwzp',
  'conservation/drop': '684:1y8j77v',
  'conservation/stores': '1065:1c943bo',
  'conservation/slide': '1053:p00jzw',
  'conservation/hook-again': '1520:1vhyam9',
  'conservation/forgot': '948:1vea51u',
  'conservation/coaster': '736:1eqwben',
  'conservation/skater': '717:4prdqx',
  'conservation/ramps': '745:mx9mhy',
  'power/per-second': '789:1by4l6b',
  'power/winch': '1001:1fp6yzn',
  'power/efficient': '682:1o7jso5',
  'power/p-graph': '1750:1rypf0z',
  'power/hook-again': '1160:lvrvm9',
  'power/car': '813:1yux0lf',
  'power/max-eff': '631:14efp8z',
  'power/lift-power': '530:qtz6v3',
  'work/stairs': '1609:2g5ned',
  'ke-gpe/serve': '1735:1dkb9z2',
  'conservation/freewheel': '1764:1x5qs8k',
  'power/crane': '1673:19c0hnu',
};

const ids = Object.keys(legacy) as (keyof typeof legacy)[];
const tasks = {
  work: ['return-tug', '-60 J', '150 J', '60 J'],
  'ke-gpe': ['motor-boost', '5 m/s', '4 m/s', '25 m/s'],
  conservation: ['buffer-strip', '96.1 J', '108.1 J', '86.1 J'],
  power: ['pump-audit', '80%', '20%', '0.8%'],
} as const;

for (const id of ids) {
  const lesson = lessons[id];
  const items = itemsOf(lesson);
  const old = legacy[id].split(' ');
  test(id + ': every unversioned step, ongoing draft and terminal index maps by identity', () => {
    assert.equal(lesson.progressRevision, 1);
    const exam = lesson.skillCheck.at(-1)!;
    const mark = questionIds(exam)[0];
    for (let index = 0; index <= old.length; index++) {
      const was = old[index];
      const state = {
        ...startState, index, picks: { hook: 'unsure' }, activeMs: 1357, finished: !was,
        outcomes: { [mark]: 'assisted' }, marks: { [mark]: [1, 2] }, wrong: { [mark]: ['wrong'] },
      };
      const save = parseProgress(JSON.stringify({ v: 2, lessonId: id, state }), lesson);
      const next = was ? items.findIndex(it => it.kind === 'screen' ? it.screen.id === was : was === 'check-intro') : items.length;
      assert.ok(next >= 0);
      assert.deepEqual(save?.state, { ...state, index: next });
      assert.deepEqual(parseProgress(JSON.stringify(save), lesson), save, 'never migrate twice');
    }
    assert.equal(parseProgress(JSON.stringify({ v: 2, lessonId: id, state: startState, revision: 99 }), lesson), null);
  });

  test(id + ': three real model investigations, then an independent transfer with no formula or answered diagram', () => {
    const [key, correct, wrong1, wrong2] = tasks[id];
    const screens = lesson.story;
    assert.equal(screens[1].kind, 'predict');
    assert.equal(screens[2].kind, 'explore');
    assert.equal(screens.filter(s => s.kind === 'explore').length, 3);
    const s = screens.at(-1);
    assert.ok(s?.kind === 'response' && 'unit' in s.answer && s.id === key);
    assert.ok(s.fig?.kind === 'energyTask');
    assert.ok(checkMeasurement(correct, s.answer));
    const [number] = correct.split(/[% ]/);
    assert.ok(!checkMeasurement(number, s.answer));
    for (const miss of [wrong1, wrong2]) {
      assert.ok(!checkMeasurement(miss, s.answer));
      assert.ok(responseMissCue(s, miss) && responseMissCue(s, miss) !== s.hint);
    }
    assert.ok(s.feedback && s.missCues && s.missCues.length >= 3);
    assert.equal(responseMissCue(s, correct), undefined);
    const front = (s.prompt + ' ' + describeEnergyTask(s.fig)).replaceAll('\u00a0',' ');
    assert.ok(!front.includes(correct) && !front.includes('½') && !front.includes('cos'));
    assert.equal(bankOf([id]).find(it => it.screen.id === key)?.screen, s);
    assert.deepEqual(questionIds(s), [key]);
  });
}

test('the previous 36 issued Practice fingerprints survive new diagrams, words and investigations', () => {
  const tags: Record<string, string> = {};
  for (const { key, screen } of [...bankOf(ids), ...examCardsOf(ids)]) {
    if (!Object.hasOwn(issued, key)) continue;
    const json = JSON.stringify(screen);
    let hash = 2166136261;
    for (let i = 0; i < json.length; i++) hash = Math.imul(hash ^ json.charCodeAt(i), 16777619);
    tags[key] = json.length + ':' + (hash >>> 0).toString(36);
  }
  assert.deepEqual(tags, issued);
});

test('both measured graph sets and the illustrated transfer tasks reach lesson and Practice display', () => {
  const scenes = new Set<string>();
  let assignments = 0;
  for (const {lessonId,screen} of [...bankOf(ids),...examCardsOf(ids)]) {
    const s = energyDisplay(lessonId, screen);
    if (s.kind === 'graphPick') for (const g of s.graphs) assert.ok(g.fig.kind === 'plot' && g.fig.measured);
    if ('fig' in s && s.fig?.kind === 'energyTask') {
      scenes.add(s.fig.scene);
      assignments++;
      assert.ok(describeEnergyTask(s.fig).length > 45);
    }
  }
  assert.equal(assignments, 20, 'both vehicle comparisons need their own evidence');
  assert.deepEqual(scenes, new Set([
    'orbit', 'mower', 'return-tug', 'stairs',
    'parking', 'vehicles', 'bowl', 'serve', 'motor-boost', 'braking',
    'skater', 'ramps', 'coasting', 'buffer-strip', 'coaster',
    'engine', 'lift', 'pump-audit', 'crane',
  ]));
});
