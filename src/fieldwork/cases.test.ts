import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { course } from '../content/course.ts';
import { lessons } from '../content/lessons.ts';
import { CASEBOOK, CASE_IDS, readInstrument, type FieldQuestion } from './cases.ts';

const firstRight = (q: FieldQuestion) => q.choices.find(c => c.right)?.label;
const meters = (label: string) => {
  const match = /^(\d+) m (east|west)$/.exec(label);
  assert.ok(match, 'both a distance and a direction are required');
  return Number(match[1]) * (match[2] === 'east' ? 1 : -1);
};

test('both complete authored cases point to real Motion lessons and usable response-specific feedback', () => {
  const motion = course.levels.find(l => l.id === 'motion')!;
  assert.deepEqual(Object.keys(CASEBOOK), [...CASE_IDS]);
  for (const id of CASE_IDS) {
    const c = CASEBOOK[id], real = motion.lessons.find(l => l.id === c.lessonId && l.ready);
    assert.ok(real && lessons[c.lessonId]);
    assert.equal(c.lessonTitle, real.title);
    for (const q of [c.prediction,c.transfer,c.coach]) {
      assert.ok(q.prompt.length > 10 && q.why.length > 25);
      assert.equal(q.choices.length, 3);
      assert.equal(q.choices.filter(o => o.right).length, 1);
      assert.equal(new Set(q.choices.map(o => o.label)).size, 3);
      assert.equal(new Set(q.choices.map(o => o.hint)).size, 3);
      assert.ok(q.choices.every(o => o.hint.length > 12));
    }
    assert.equal(new Set([c.prediction.prompt,c.transfer.prompt,c.coach.prompt]).size, 3);
  }
});
test('both clocks follow the same 24 m journey, and only the whole-trip time changes when stopped', () => {
  for (const s of [0,1] as const) {
    const read = readInstrument('two-clocks',s);
    const [leg1,stop,leg2] = read.segments;
    assert.deepEqual([leg1,stop,leg2], [4,s === 1 ? 4 : 0,4]);
    assert.equal(read.mark,12);
    const moving = leg1 + leg2, elapsed = moving + stop;
    assert.equal(3 * moving, 24);
    assert.deepEqual(read.metrics.map(m => m.value), [elapsed+' s','8 s',24/elapsed+' m/s']);
  }
  assert.equal(firstRight(CASEBOOK['two-clocks'].prediction), 'Whole-trip clock only');
});
test('switching the signed turn travels every extra metre twice but keeps the finish fixed', () => {
  const a = readInstrument('turning-point',0), b = readInstrument('turning-point',1);
  assert.deepEqual([a.mark,b.mark], [8,12]);
  for (const read of [a,b]) {
    const [east,west] = read.segments;
    assert.ok(east>0 && west<0); assert.equal(east+west,+2);
    assert.deepEqual(read.metrics.map(m=>m.value), [Math.abs(west)+' m west',(east-west)+' m','2 m east']);
  }
  assert.equal(Number.parseFloat(b.metrics[1].value)-Number.parseFloat(a.metrics[1].value), 2*(b.mark-a.mark));
  assert.equal(firstRight(CASEBOOK['turning-point'].prediction), 'Distance only');
});
test('inverse deadline problem: the keyed stop meets the deadline exactly, and any extra time fails', () => {
  const q = CASEBOOK['two-clocks'].transfer;
  const answers = q.choices.map(o => ({ seconds:Number.parseFloat(o.label),right:o.right }));
  const timeFor60m = 60 / 4;
  assert.ok(answers.every(a => a.right === (timeFor60m + a.seconds === 20)));
  const max = answers.find(a => a.right)!.seconds;
  assert.equal(max, 5); assert.ok(timeFor60m + max + 0.001 > 20);
  assert.equal(firstRight(CASEBOOK['two-clocks'].coach), 'Trip average = 36 ÷ 12 = 3 m/s');
  assert.equal(36/(36/3+4),2.25);
});
test('inverse survey: enumerate turn positions, reject the finish as a turn, check the signed answer', () => {
  const finish = -10, pathLength = 30;
  const hasThisJourney = (turn: number) => turn > 0 && turn + Math.abs(finish-turn) === pathLength;
  const candidates = Array.from({length:51},(_,i)=>i-20).filter(hasThisJourney);
  assert.deepEqual(candidates, [10]);
  assert.ok(CASEBOOK['turning-point'].transfer.choices.every(o => o.right === hasThisJourney(meters(o.label))));
  assert.equal(firstRight(CASEBOOK['turning-point'].coach),'Return leg = +2 m');
  assert.deepEqual([6 + 2,6 - 2],[8,4]);
});
