import { test } from 'node:test';
import assert from 'node:assert/strict';
import { puckTones } from '../theme/tokens.ts';
import { PUCK_FACE, PUCK_W, puckArt } from './puck.ts';

const t = { ...puckTones('motion', false, 'next'), key: '#010203', arc: '#040506', lit: '#070809', mark: '#0A0B0C' };
const art = (total: number, done = 0) => puckArt('next', t, { total, done });

test('an unchaptered lesson has no false chapter or tiny arc; a single chapter wraps the long way round', () => {
  assert.doesNotMatch(art(0), /<path [^>]*(?:#040506|#070809)/);
  assert.match(art(1, 1), /A[\d.]+ [\d.]+ 0 1 1 [^"]+"[^>]+#070809/);
  const partlyDone = art(4, 1);
  assert.equal(partlyDone.split(t.lit).length - 1, 1);
  // Once progress starts, the unlit sectors must contrast with the white ones even in light mode.
  assert.equal(partlyDone.split(`stroke="${t.front}"`).length - 1, 3);
});

test('the cap has a continuous concentric edge and clears the back of the channel', () => {
  const svg = art(0);
  const ellipse = (color: string) => {
    const tag = [...svg.matchAll(/<ellipse [^>]*>/g)].find(([s]) => s.includes(color))?.[0];
    assert.ok(tag, color);
    const number = (name: string) => Number(new RegExp(name + '="([\\d.]+)"').exec(tag)?.[1]);
    return { cx: number('cx'), cy: number('cy'), rx: number('rx'), ry: number('ry'), stroke: number('stroke-width') || 0 };
  };
  const top = ellipse(t.key);
  const ring = ellipse(t.arc);
  assert.equal(top.cx, PUCK_W / 2);
  assert.equal(top.cx, ring.cx);
  assert.equal(top.cy, PUCK_FACE);
  assert.ok(top.stroke > 0);
  assert.ok(Math.abs(top.ry / top.rx - ring.ry / ring.rx) < 0.001);
  assert.ok(top.cy - top.ry - top.stroke / 2 > ring.cy - ring.ry + ring.stroke / 2 + 1);
});

test('the five state marks can be told apart even without colour', () => {
  const states = ['next', 'open', 'done', 'gold', 'locked'] as const;
  const marks = states.map(look => puckArt(look, t).split('<').filter(tag => tag.includes(t.mark)).join(''));
  assert.ok(marks.every(Boolean));
  assert.equal(new Set(marks).size, states.length);
});
