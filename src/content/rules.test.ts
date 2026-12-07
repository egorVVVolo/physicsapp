// Check content integrity here. Editorial decisions live in docs/LESSON_FRAMEWORK.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from './lessons.ts';
import { samples } from './samples.ts';
import { boxesOf } from '../session/build.ts';
import {
  ACC_IDS, BEAM_IDS, CANDIDATE_IDS, COMPARE_IDS, EQUATION_IDS, FLOW_IDS, LADDER_IDS,
  PAIR_IDS, POLE_IDS, SKETCH_IDS, SLEDGE_IDS, isQuestion, questionIds,
  type BuildScreen, type Fig, type Screen,
} from './types.ts';

function checkText(text: string, where: string) {
  assert.ok(text.trim(), where + ': text is present');
  assert.equal(text.split('**').length % 2, 1, where + ': paired bold markers');
}

function checkIds(items: readonly { id: string }[], where: string) {
  assert.equal(new Set(items.map(item => item.id)).size, items.length, where + ': unique ids');
}

function checkOptions(options: readonly { id: string; label: string; correct?: true }[], where: string) {
  assert.ok(options.length >= 2, where + ': at least two options');
  checkIds(options, where);
  assert.equal(options.filter(option => option.correct).length, 1, where + ': exactly one correct option');
  for (const option of options) checkText(option.label, where);
}

function checkBuild(screen: BuildScreen) {
  const { id, equation, boxes, chips, result, choose } = screen;
  const slots = boxesOf(equation);
  assert.ok(slots.length > 0, id + ': the equation has boxes');
  assert.deepEqual([...slots].sort(), Object.keys(boxes).sort(), id + ': every equation box has an answer');
  checkIds(chips, id);
  const answers = new Set(Object.values(boxes));
  for (const answer of answers) assert.ok(chips.some(chip => chip.id === answer), id + ': missing chip ' + answer);
  assert.ok(Number.isFinite(result.value), id + ': finite result');
  checkText(result.unit, id + ': result unit');
  if (choose) checkOptions(choose.options, id + ': equation choice');
}

const graphKinds: readonly Fig['kind'][] = ['graph', 'throwVt', 'brakeVt', 'fallGraph', 'fallVt', 'plot', 'vt', 'material'];

function checkScreen(screen: Screen) {
  const id = screen.id;
  if ('prompt' in screen) checkText(screen.prompt, id);
  if ('why' in screen) checkText(screen.why, id + ': explanation');

  switch (screen.kind) {
    case 'text':
      assert.ok(screen.body.length > 0, id + ': at least one paragraph');
      for (const paragraph of screen.body) checkText(paragraph, id);
      break;
    case 'intro':
      checkText(screen.body, id);
      break;
    case 'choice':
    case 'predict':
      checkOptions(screen.options, id);
      if (screen.kind === 'predict') {
        assert.ok(!screen.options.some(option => option.correct && option.id === 'unsure'), id + ': unsure is ungraded');
      }
      break;
    case 'tapFig':
      checkOptions(screen.options, id);
      checkText(screen.instruction, id);
      assert.deepEqual(screen.options.map(option => option.id).sort(), [...targets(screen.fig)].sort(), id + ': options match tap targets');
      break;
    case 'explore':
      checkOptions(screen.question.options, id);
      checkText(screen.instruction, id);
      break;
    case 'build':
      checkBuild(screen);
      break;
    case 'order':
      assert.ok(screen.steps.length >= 2, id + ': at least two statements');
      checkIds(screen.steps, id);
      break;
    case 'spotError': {
      assert.ok(screen.lines.length >= 2, id + ': at least two lines');
      checkIds(screen.lines, id);
      const wrong = screen.lines.filter(line => line.wrong);
      assert.equal(wrong.length, 1, id + ': exactly one erroneous line');
      assert.ok(wrong[0].fix, id + ': the error has a correction');
      break;
    }
    case 'sort': {
      assert.ok(screen.bins.length >= 2 && screen.bins.length <= 3, id + ': the sort layout supports two or three bins');
      assert.ok(screen.items.length > 0, id + ': cards to sort');
      checkIds(screen.bins, id);
      checkIds(screen.items, id);
      for (const item of screen.items) {
        assert.ok(screen.bins.some(bin => bin.id === item.bin), id + ': valid bin for ' + item.id);
      }
      break;
    }
    case 'estimate': {
      const { min, max, step } = screen.scale;
      assert.ok(max > min && step > 0, id + ': positive slider range and step');
      assert.ok(screen.answer >= min && screen.answer <= max, id + ': answer lies on the scale');
      assert.ok(screen.tolerance >= step, id + ': tolerance is at least one slider step');
      break;
    }
    case 'worked':
      assert.ok(screen.steps.length > 0, id + ': worked example has steps');
      if (screen.last) checkOptions(screen.last.options, id);
      break;
    case 'graphPick':
      assert.deepEqual(screen.graphs.map(graph => graph.id), ['A', 'B', 'C'], id + ': labels match the graph picker');
      assert.equal(screen.graphs.filter(graph => graph.correct).length, 1, id + ': exactly one correct graph');
      for (const graph of screen.graphs) assert.ok(graphKinds.includes(graph.fig.kind), id + ': valid graph figure');
      break;
    case 'examCard':
      assert.ok(screen.parts.length > 0, id + ': at least one marked part');
      checkIds(screen.parts, id);
      for (const part of screen.parts) {
        const partId = id + '.' + part.id;
        assert.ok(Number.isInteger(part.marks) && part.marks > 0, partId + ': positive mark count');
        if (part.kind === 'choice') checkOptions(part.options, partId);
        if (part.kind === 'order') {
          assert.ok(part.steps.length >= 2, partId + ': at least two statements');
          checkIds(part.steps, partId);
        }
        if (part.kind === 'build') {
          assert.ok(part.marks <= boxesOf(part.build.equation).length, partId + ': marks fit the scoring method');
          checkBuild({ ...part.build, id: partId, kind: 'build', prompt: part.text, why: part.why });
        }
      }
      break;
  }
}

function targets(fig: Fig): readonly string[] {
  if (fig.kind === 'pairs') return PAIR_IDS;
  if (fig.kind === 'vt') return fig.phases.map((p) => p.id);
  if (fig.kind === 'throw') return fig.candidates ? ACC_IDS : [];
  if (fig.kind === 'equations') return EQUATION_IDS;
  if (fig.kind === 'graph') return fig.parts?.map((part) => part.id) ?? [];
  if (fig.kind === 'sledge') return fig.targets ? SLEDGE_IDS : [];
  if (fig.kind === 'ladder') return fig.candidates ? LADDER_IDS : [];
  if (fig.kind === 'pole') return fig.candidates ? POLE_IDS : [];
  if (fig.kind === 'beam') return fig.candidates ? BEAM_IDS : [];
  if (fig.kind === 'flow') return FLOW_IDS;
  if (fig.kind === 'material') return fig.view === 'compare' ? COMPARE_IDS : fig.view === 'sketch' && fig.targets ? SKETCH_IDS : [];
  if (fig.kind === 'spring') return fig.view === 'lines' ? (fig.lines ?? []).map((l) => l.id) : [];
  if (fig.kind !== 'lift') return [];
  return fig.candidates ? CANDIDATE_IDS : [];
}

test('gallery samples are valid screens', () => {
  for (const { screen } of samples) checkScreen(screen);
});

for (const lesson of Object.values(lessons)) {
  const screens = [...lesson.story, ...lesson.skillCheck];
  test(lesson.id + ': screens have valid content and distinct progress keys', () => {
    assert.ok(lesson.story.length > 0);
    assert.ok(lesson.skillCheck.every(screen => isQuestion(screen) || screen.kind === 'examCard'));
    checkIds(screens, lesson.id);
    const progressKeys = screens.flatMap(questionIds);
    assert.equal(new Set(progressKeys).size, progressKeys.length, 'question keys must not collide');
    for (const screen of screens) checkScreen(screen);
  });

  test(lesson.id + ': chapters and revisits refer to earlier or existing steps', () => {
    const chapterIndexes = lesson.chapters.map(chapter => lesson.story.findIndex(screen => screen.id === chapter.from));
    if (chapterIndexes.length > 0) assert.equal(chapterIndexes[0], 0, 'first chapter starts at the beginning');
    for (const [index, start] of chapterIndexes.entries()) {
      assert.ok(start >= 0 && (index === 0 || start > chapterIndexes[index - 1]), 'chapter starts point to distinct story screens in order');
    }
    for (const [index, screen] of screens.entries()) {
      if ((screen.kind !== 'choice' && screen.kind !== 'estimate') || !screen.revisitOf) continue;
      assert.ok(screens.slice(0, index).some(earlier => earlier.id === screen.revisitOf && earlier.kind === 'predict'), screen.id + ': revisits an earlier prediction');
    }
  });
}
