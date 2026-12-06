import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessonArt } from './lessons/index.ts';
import { motionColors } from './lessons/colors.ts';
import { course } from '../content/course.ts';
import { drum, mapMetrics } from '../map/layout.ts';

const ids = course.levels.flatMap(level => level.lessons.filter(r => r.ready).map(r => r.id));
const darkLight = [false, true] as const;
const nodes = (svg: string) => [...svg.matchAll(/<(?:path|polygon|circle|ellipse|rect) /g)].length;

test('all 28 map assets retain a usable compact drawing box and bounded byte cost', () => {
  assert.equal(ids.length, 28);
  for (const dark of darkLight) {
    const m = mapMetrics(320, 324);
    const adjacent = drum(m.row, m.row);
    let bytes = 0;
    for (const id of ids) {
      const art = lessonArt(id, dark)!;
      const w = Math.min(m.artW, m.artH * art.width / art.height);
      const h = w * art.height / art.width;
      assert.ok(w * adjacent.scale >= 60 && h * adjacent.scale >= 75, id + ' is not a tiny sliver');
      assert.ok(art.width <= 460 && art.height <= 480, id + ' has no runaway viewBox');
      bytes += Buffer.byteLength(art.xml);
    }
    // Previous total: 148,755, without the pucks (same in both versions).
    assert.ok(bytes <= 150250, `all ${ids.length} map assets: ${bytes} SVG bytes`);
    for (const id of ['average-speed','position-graph','measuring-g','motion-workout','density-upthrust']) {
      const art=lessonArt(id,dark)!;
      assert.ok(nodes(art.xml)<=28 && !/<(text|filter|image|linearGradient)\b/.test(art.xml),id);
    }
  }
});

const luminance = (hex: string) => {
  const values = hex.slice(1).match(/../g)!.map(x => parseInt(x, 16) / 255)
    .map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  return values[0] * .2126 + values[1] * .7152 + values[2] * .0722;
};
const contrast = (a: string, b: string) => {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x,y)+.05) / (Math.min(x,y)+.05);
};

test('a position graph has contrasting axes and a visually level interval, not an isometric slope', () => {
  for (const dark of darkLight) {
    const art = lessonArt('position-graph',dark)!;
    const c = dark ? motionColors.dark : motionColors.light;
    assert.ok(contrast(c['axis-ink'], c['p-left'])>=3);
    assert.ok(art.xml.includes('M22 18V109H164'));
    assert.ok(art.xml.includes('L64 54H118'));
    assert.match(art.label,/stays level/);
  }
  assert.notEqual(lessonArt('position-graph',true)?.xml, lessonArt('motion-workout',true)?.xml);
});

test('workout art describes practice without implying a medal on a locked or open puck', () => {
  for (const dark of darkLight) {
    const work = lessonArt('motion-workout', dark)!;
    assert.match(work.label, /pencil/);
    assert.doesNotMatch(work.label, /check|gold|done|earned/i);
  }
});
