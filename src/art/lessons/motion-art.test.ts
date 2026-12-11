import { test } from 'node:test';
import assert from 'node:assert/strict';
import { outline } from '../../content/motion/outline.ts';
import { lessonArt, lessonFlight } from './index.ts';
import { FLIGHT, TIME_IN_PICTURE, flightScreenPoint } from './motion.ts';

test('Motion art uses the lesson situations and keeps the map and Home camera caches separate', () => {
  for (const dark of [false, true]) {
    const cart = lessonArt('average-speed', dark)!;
    const wide = lessonArt('average-speed', dark, 'home')!;
    assert.match(cart.label, /cart.*gate/);
    assert.ok(wide.width > cart.width);
    assert.match(wide.label, /two .*gates/);
    assert.equal(lessonArt('average-speed', dark, 'map'), cart);
    assert.equal(lessonArt('average-speed', dark, 'home'), wide);
    assert.notEqual(cart.xml, wide.xml);
    assert.match(lessonArt('another-seat', dark)!.label, /window.*platform clock/);
    assert.match(lessonArt('distance-direction', dark)!.label, /route.*displacement/);
    assert.match(lessonArt('position-graph', dark)!.label, /pen.*level/);
    assert.match(lessonArt('velocity-graph', dark)!.label, /positive.*negative/);
    assert.doesNotMatch(lessonArt('velocity-graph', dark)!.label, /ball/);
    const pictures = outline.map(([id]) => lessonArt(id, dark)!);
    for (const { label, xml } of [...pictures, wide]) {
      assert.ok([...xml.matchAll(/<(?:path|polygon|circle|ellipse|rect) /g)].length <= 28, label);
      assert.doesNotMatch(xml, /<(text|filter|image|linearGradient)\b|NaN|undefined|var\(/, label);
    }
  }
});

test('one clock: a horizontal release and a drop share the same heights on screen', () => {
  const ticks = TIME_IN_PICTURE;
  const [x0, y0] = flightScreenPoint(0);
  const [dropX] = flightScreenPoint(0, true);
  assert.ok(x0 - dropX > FLIGHT.R * 2, 'the two observations are distinct');
  for (let i = 0; i <= 12; i++) {
    const t = ticks * i / 12;
    const [x, y] = flightScreenPoint(t);
    const [sx, sy] = flightScreenPoint(t, true);
    assert.ok(Math.abs(sx - dropX) < 1e-8, 'nothing moves sideways in the drop lane');
    assert.ok(Math.abs(y - sy) < 1e-8, 'projection must not introduce vertical drift');
    assert.ok(Math.abs(y - y0 - 0.5 * t * t) < 1e-8);
    assert.ok(Math.abs(x - x0 - (flightScreenPoint(ticks)[0] - x0) * i / 12) < 1e-8);
  }
  for (const dark of [false, true]) {
    const f = lessonFlight('one-clock', dark)!;
    const art = lessonArt('one-clock', dark)!;
    assert.equal(f.ticks, ticks);
    const countBalls = (xml: string) => [...xml.matchAll(new RegExp(`<circle [^>]+r="${FLIGHT.R}"`, 'g'))].length;
    assert.equal(countBalls(art.xml), 2, 'both final balls are present at rest');
    assert.equal(countBalls(f.still), 0, 'neither ball remains at ground level during the flight');
    assert.equal(f, lessonFlight('one-clock', dark), 'crossing this row does not rebuild the apparatus');
    assert.equal(f.still.match(/viewBox="[^"]+"/)?.[0], art.xml.match(/viewBox="[^"]+"/)?.[0]);
    for (let t = 0; t <= ticks; t += 0.1) {
      const [x, y] = flightScreenPoint(t);
      assert.ok(x - f.origin.x >= FLIGHT.R && x - f.origin.x <= art.width - FLIGHT.R);
      assert.ok(y - f.origin.y >= FLIGHT.R && y - f.origin.y <= art.height - FLIGHT.R);
    }
  }
});
