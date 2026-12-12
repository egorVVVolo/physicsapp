import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from '../content/lessons.ts';
import { predictionMarks } from './breakdown.ts';
import { startState } from './logic.ts';
import * as puzzle from './puzzle.ts';

// The middle calculation in a chapter can use a different experiment entirely.
// Keep both identifiers explicit: the historical exclusion is part of saved Practice queues.
const returns = [
  ['free-body', 'hook-again', 'hook-again'],
  ['f-ma', 'hook-again', 'hook-again'],
  ['normal-reaction', 'reading', 'hook-again'],
  ['terminal-velocity', 'vt-build', 'hook-again'],
  ['momentum', 'stop-build', 'hook-again'],
  ['collisions', 'recoil', 'hook-again'],
  ['moments', 'bar', 'hook-again'],
  ['balance', 'painter', 'hook-again'],
  ['work', 'ramp-error', 'hook-again'],
  ['ke-gpe', 'ratio', 'ratio'],
  ['conservation', 'sea-speed', 'hook-again'],
  ['power', 'why-cube', 'hook-again'],
  ['density-upthrust', 'hook-again', 'hook-again'],
  ['viscosity', 'hook-again', 'hook-again'],
  ['hooke', 'half', 'half'],
  ['young', 'cp2', 'hook-again'],
  ['material-graphs', 'left-strain', 'left-strain'],
  ['strain-energy', 'times', 'times'],
];

test('lesson celebrations follow the opening prediction, not the Practice exclusion', () => {
  for (const [id, excluded, answer] of returns) {
    assert.equal(puzzle.puzzleQuestionId(lessons[id]), excluded, id);
    assert.equal(puzzle.puzzleMoment(lessons[id])?.id, answer, id);
  }
  for (const lesson of Object.values(lessons).filter(l => l.edition === 'motion')) {
    assert.equal(puzzle.puzzleMoment(lesson)?.id, puzzle.puzzleQuestionId(lesson), lesson.id);
  }
});

test('a summary counts only the actual answer, even when the chapter starts with a note or an experiment', () => {
  for (const [id, excluded, answer] of returns) {
    const lesson = lessons[id];
    const hook = lesson.story.find(s => s.kind === 'predict')!;
    const wrong = hook.options.find(o => !o.correct)!;
    const state = { ...startState, picks: { [hook.id]: wrong.id } };
    if (excluded !== answer) {
      assert.deepEqual(predictionMarks(lesson, { ...state, outcomes: { [excluded]: 'independent' } }), [false], id);
    }
    assert.deepEqual(predictionMarks(lesson, { ...state, outcomes: { [answer]: 'independent' } }), [false, true], id);
    assert.deepEqual(predictionMarks(lesson, { ...state, outcomes: { [answer]: 'revealed' } }), [false, false], id);
  }
});
