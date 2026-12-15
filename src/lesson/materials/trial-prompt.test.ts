import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../../content/lessons.ts';
import { questionIds, type ExploreScreen } from '../../content/types.ts';
import { trialPrompt } from './trial-prompt.ts';

function lab(id: string, key: string): ExploreScreen {
  const screen = lessons[id].story.find(s => s.id === key);
  assert.ok(screen?.kind === 'explore');
  return screen;
}

const plain = (s: ExploreScreen, value: number) => trialPrompt(s, value).replaceAll('\u00a0', ' ');

test('phone recall uses the current trial, including an overshoot or a different block, without printing a solution', () => {
  const detector = lab('hooke', 'graph');
  assert.match(plain(detector, 3.5), /3\.5 N.*1\.0 cm short/);
  assert.match(plain(detector, 5), /5\.0 N.*2\.0 cm past/);
  assert.doesNotMatch(plain(detector, 4), /4(\.0)? N|short|past/);
  const wire = lab('young', 'graph');
  assert.match(plain(wire, 30), /30 N.*same strain.*120 N/);
  assert.match(plain(wire, 10), /10 N.*less strain/);
  assert.match(plain(wire, 40), /40 N.*more strain/);
  const press = lab('young', 'press');
  for (const [area, shortening] of [[25, '0.080'], [50, '0.040'], [75, '0.027'], [100, '0.020']] as const) {
    const text = plain(press, area);
    assert.ok(text.includes(area + ' mm²') && text.includes(shortening + ' mm'));
    assert.match(text, /smallest.*0\.030 mm/);
  }
});

test('phone recall distinguishes full return, a permanent intercept and both sides of the energy reversal', () => {
  const strips = lab('material-graphs', 'unload-samples');
  for (const load of [3,3.5,4]) {
    const text = plain(strips, load);
    assert.match(text, /3\.5 N.*0\.00 mm.*4\.0 N.*0\.20 mm/);
    assert.doesNotMatch(text, /recovers|stays longer|above|below/);
  }
  const copper = lab('material-graphs', 'release');
  assert.match(plain(copper, 1), /4\.0 × 10⁻³/);
  assert.match(plain(copper, 1), /returned to zero/);
  assert.match(plain(copper, 3.5), /3\.5.*1\.7 × 10⁻³/);
  assert.match(plain(copper, 5), /3\.0 × 10⁻³/);
  const pair = lab('strain-energy', 'mean-push');
  assert.match(plain(pair, 25), /0\.14 J/);
  assert.match(plain(pair, 100), /0\.36 J/);
  assert.doesNotMatch(plain(pair, 100), /bigger push|farther/);
});

test('all trials keep their authored answers and only Materials uses a contextual prompt', () => {
  let others = 0;
  for (const [id, lesson] of Object.entries(lessons)) {
    for (const screen of lesson.story) {
      if (screen.kind !== 'explore') continue;
      const before = JSON.stringify(screen);
      const own = ['hooke', 'young', 'material-graphs', 'strain-energy'].includes(id);
      const { min, max, step } = screen.slider;
      for (let v = min; v <= max; v += own ? step : max - min || 1) {
        const prompt = trialPrompt(screen, v);
        assert.doesNotMatch(prompt, /undefined|NaN|Infinity/);
        if (!own) {
          assert.equal(prompt, screen.question.prompt);
          others++;
        }
      }
      assert.deepEqual(questionIds(screen), []);
      assert.equal(JSON.stringify(screen), before);
    }
  }
  assert.ok(others > 0);
});

test('compare adjacent, complete strips from the actual launcher without giving away the new spring', () => {
  const screen = lab('strain-energy', 'graph');
  assert.match(plain(screen, 5), /0\.140 J.*0\.180 J.*2 N.*cm/);
  assert.match(plain(screen, 4), /0\.100 J.*0\.140 J/);
  assert.match(plain(screen, 3.5), /0\.080 J.*0\.120 J/);
  assert.match(plain(screen, 2), /0\.020 J.*0\.060 J/);
  for (const v of [0, 0.5, 1, 1.5]) assert.equal(plain(screen, v), screen.question.prompt.replaceAll('\u00a0', ' '));
  assert.doesNotMatch(plain(screen, 5), /0\.07 J|0\.09 J|4 to 5/);
});
