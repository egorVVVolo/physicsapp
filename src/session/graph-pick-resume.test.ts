import test from 'node:test';
import assert from 'node:assert/strict';
import { velocityGraph } from '../content/motion/velocity.ts';
import { itemsOf, parseProgress, recordWrong, startState } from './logic.ts';
import { resumeQuestion } from './question-resume.ts';

test('reloading the hoist graph after an independent miss restores reveal, not a fresh attempt', () => {
  const index = itemsOf(velocityGraph).findIndex(item => item.kind === 'screen' && item.screen.id === 'hoist-velocity-trace');
  const item = itemsOf(velocityGraph)[index];
  assert.ok(item.kind === 'screen' && item.screen.kind === 'graphPick');
  const graph = item.screen;
  const miss = graph.graphs.find(g => !g.correct)!.id;
  const missed = recordWrong({ ...startState, index }, graph.id, miss);
  const reopened = parseProgress(JSON.stringify({
    v: 2, lessonId: velocityGraph.id, revision: velocityGraph.progressRevision, state: missed,
  }), velocityGraph);
  assert.ok(reopened);
  assert.deepEqual(resumeQuestion(graph.graphs, reopened.state.wrong[graph.id], reopened.state.outcomes[graph.id], item.phase), {
    selected: miss, wrong: [miss], status: 'revealed',
  });
  assert.equal(resumeQuestion(graph.graphs, [], 'independent', item.phase).status, 'right');
  assert.equal(resumeQuestion(graph.graphs, [miss], undefined, 'story').status, 'retry');
});
