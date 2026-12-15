import test from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../../content/course.ts';
import { lessons } from '../../content/lessons.ts';
import { learnerScreen } from '../../content/learner-screen.ts';
import { predictionAction, predictionPrompt } from './prompts.ts';

function hook(id: string) {
  const raw = lessons[id].story.find(s => s.id === 'hook');
  assert.ok(raw);
  const screen = learnerScreen(id, raw);
  assert.equal(screen.kind, 'predict');
  return screen;
}

test('short questions still specify what changes and what stays fixed beside the apparatus', () => {
  const cues: Record<string, RegExp> = {
    'free-body': /upward push.*crate’s weight/,
    'f-ma': /Friction stays at 100\sN.*150\sN pull doubles.*acceleration/,
    'normal-reaction': /starts upward.*scale reading/,
    'terminal-velocity': /Same shape.*4× the weight.*steady speed/,
    momentum: /change in momentum.*magnitude/,
    collisions: /putty joins.*travel together/,
    moments: /40\sN.*turning effect/,
    balance: /Cut where it balances.*weighs more/,
    work: /steady speed.*hand.*transfers more energy/,
    'ke-gpe': /motor work.*Ignore resistance and wheel rotation/,
    conservation: /Ignore drag.*greatest speed.*before impact/,
    power: /Drag grows as v².*Double the steady speed.*power against drag/,
    'density-upthrust': /overboard without spilling.*sinks.*level settle/,
    viscosity: /Stokes’ law.*larger ball.*terminal speed/,
    hooke: /spring in half.*stretch.*3\.0\sN/,
    young: /Same steel and pull.*linear.*B’s stretch.*A’s/,
    'material-graphs': /strain remains.*load comes off/,
    'strain-energy': /Double the compression.*stored energy/,
  };
  const active = course.levels.flatMap(section => section.id === 'motion' ? [] :
    section.lessons.filter(l => l.ready).map(l => l.id));
  assert.deepEqual(Object.keys(cues).sort(), active.sort());
  for (const id of active) {
    const s = hook(id);
    const before = JSON.stringify(s);
    assert.match(predictionPrompt(id, s), cues[id], id);
    assert.equal(JSON.stringify(s), before, id + ': the prompt is a display projection only');
    assert.equal(predictionPrompt(id, { ...s, fig: undefined }), s.prompt);
    assert.equal(predictionPrompt(id, { ...s, id: 'elsewhere' }), s.prompt);
  }
});

test('archived, mismatched and full-context questions keep their original text', () => {
  const s = hook('momentum');
  for (const id of ['f-ma', 'average-speed', 'unknown', 'constructor', '__proto__']) {
    assert.equal(predictionPrompt(id, s), s.prompt);
  }
  for (const id of ['collisions', 'conservation', 'density-upthrust']) {
    const source = hook(id);
    assert.equal(predictionPrompt(id, source), source.prompt);
  }
});
test('the short pull label refers to the force used on the next step', () => {
  const screen = hook('f-ma');
  const next = lessons['f-ma'].story[2];
  assert.ok(screen.fig?.kind === 'crate' && 'fig' in next && next.fig?.kind === 'crate');
  assert.equal(screen.fig.force, 2 * next.fig.force);
  assert.equal(predictionAction('f-ma', screen), 'Test ' + next.fig.force + '\u00a0N');
  assert.equal(predictionAction('free-body', screen), screen.after);
  assert.equal(predictionAction('f-ma', { ...screen, id: 'other' }), screen.after);
});
