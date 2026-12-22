import assert from 'node:assert/strict';
import test from 'node:test';
import { explanationSteps, resultCopy, verdictCopy, verdictStage, verdictStatus } from './verdict-copy.ts';

test('settled: lead is visible, equation punctuation and decimals stay intact', () => {
  assert.deepEqual(verdictCopy({tone:'ok', title:'Correct!', why:'The displacement is 2.5 m. The area below zero subtracts from the total.'}, 'settled'),
    {summary:'The displacement is 2.5 m.', detail:'The area below zero subtracts from the total.'});
});
test('a retry exposes only the authored hint, even if a full solution was supplied', () => {
  assert.deepEqual(verdictCopy({tone:'bad', title:'Not quite', text:'Check the sign of the slope.', why:'The answer is −3 m/s.'}, 'retry'),
    {summary:'Check the sign of the slope.', detail:''});
  assert.equal(verdictStage('Try again'), 'retry');
  assert.equal(verdictStage('Next part'), 'settled');
});
test('a mark can coexist with an explanation without changing the grade', () => {
  assert.deepEqual(verdictCopy({tone:'bad', title:'Partly correct', text:'1/2 marks.', why:'Gravity acts down. Upward speed decreases.'}, 'settled'),
    {summary:'1/2 marks. Gravity acts down.', detail:'Upward speed decreases.'});
});
test('a short reason needs no empty Why button; a distinct explanation stays optional', () => {
  assert.deepEqual(verdictCopy({tone:'ok', title:'Correct!', why:'The slope is negative.'}, 'settled'),
    {summary:'The slope is negative.', detail:''});
  assert.deepEqual(verdictCopy({tone:'bad',title:'Not quite',text:'You used distance, not displacement.',why:'A return journey has zero net displacement.'},'settled'),
    {summary:'You used distance, not displacement.',detail:'A return journey has zero net displacement.'});
});
test('a pedagogical abbreviation is not a sentence boundary', () => {
  const why='Compare Fig. A with B. Both graphs cross zero.';
  assert.deepEqual(verdictCopy({tone:'ok',title:'Correct!',why},'settled'), {summary:'Compare Fig. A with B.',detail:'Both graphs cross zero.'});
});

test('sort, spot-error and estimate receipts show the reason immediately, not just the revealed value', () => {
  for (const text of ['Here is where each one goes.', 'The mistake is in line 2.', 'You said 2 N, it is 3 N.', 'Close: you said 3.2 N, it is 3 N.']) {
    assert.deepEqual(verdictCopy({tone:'bad', title:'Not quite', text, why:'The resultant acts upward. Check the two force arrows.'}, 'settled'),
      {summary:text + ' The resultant acts upward.', detail:'Check the two force arrows.'});
  }
});

test('the checked action names the actual outcome, not only its color', () => {
  assert.equal(verdictStatus({ tone: 'ok', title: 'Correct on retry' }), 'correct');
  assert.equal(verdictStatus({ tone: 'bad', title: 'Look again' }), 'incorrect');
  assert.equal(verdictStatus({ tone: 'neutral', title: 'Try the example' }), undefined);
  for (const [status, copy] of (Object.keys(resultCopy) as (keyof typeof resultCopy)[]).map(status => [status, resultCopy[status]] as const)) {
    assert.equal(verdictStatus({ tone: 'neutral', title: 'Reviewed', status }), status);
    assert.ok(copy.label.length > 0);
    if (status !== 'correct' && status !== 'equation-correct' && status !== 'force-correct') assert.notEqual(copy.tone, 'ok');
    if (!['correct', 'equation-correct', 'force-correct', 'incorrect'].includes(status)) assert.equal(copy.tone, 'neutral');
  }
});

test('worked explanations keep decimals, units and figure references together', () => {
  const steps = ['From P to R the glider travels 0.8 − 0.2 = 0.6 m.', 'Two intervals of 0.25 s make 0.5 s.', 'Average speed = 0.6 ÷ 0.5 = 1.2 m/s.'];
  assert.deepEqual(explanationSteps(steps.join(' ')), steps);
  assert.deepEqual(explanationSteps('Read Fig. A first. The displacement is 2.5 m.'), ['Read Fig. A first. The displacement is 2.5 m.']);
  const full = 'Read Fig. A first. **The displacement is 2.5 m. The car then stops.** Count the time spent waiting as part of the trip.';
  assert.deepEqual(explanationSteps(full), ['Read Fig. A first.', full.slice(19)]);
});
