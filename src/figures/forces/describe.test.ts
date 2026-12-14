import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from '../../content/lessons.ts';
import { forcesDisplay } from '../../content/forces-display.ts';
import { describeForces } from './describe.ts';

const scoped = new Set(['crate', 'ladder', 'pulley', 'particle', 'scales', 'pairs', 'lift', 'liftPair', 'fall', 'fallVt']);
for (const id of ['free-body', 'f-ma', 'normal-reaction', 'terminal-velocity']) {
  test(`${id}: descriptions for the data, not the answers`, () => {
    const lesson = lessons[id];
    for (const raw of [...lesson.story, ...lesson.skillCheck]) {
      const view = forcesDisplay(id, raw);
      const figs = view.kind === 'graphPick' ? [view.scene, ...view.graphs.map(g => g.fig)] : ['fig' in view && view.fig];
      for (const fig of figs) {
        if (!fig || !scoped.has(fig.kind)) continue;
        const text = describeForces(fig) || '';
        assert.ok(text.length > 23, view.id);
        assert.doesNotMatch(text, /NaN|undefined|correct|answer|Infinity/);
        if (fig.kind === 'crate' && fig.ask?.some(a => a.force === 'N')) assert.doesNotMatch(text, /332|452/);
        if (fig.kind === 'crate' && fig.ask?.some(a => a.force === 'F')) assert.doesNotMatch(text, /104|103\.9/);
        if (fig.kind === 'lift' && fig.unknownN) assert.doesNotMatch(text, /880|885|886|69\.2/);
        if (fig.kind === 'fall' && fig.speeds === 'unknown') assert.doesNotMatch(text, /2\.4|twice/);
        if (fig.kind === 'particle' && fig.study === 'sign-cables') assert.doesNotMatch(text, /70 N/);
      }
    }
  });
}
