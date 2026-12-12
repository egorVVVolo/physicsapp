import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wireScale, wireTrace, type WireReading, type WireTraceProps } from './wire-geometry.ts';

const T = {
  loading: [[0.20, 0], [0.70, 10], [1.20, 20], [1.70, 26], [2.20, 28]],
  unloading: [[2.20, 28], [1.50, 14], [0.80, 0]],
} as const;
const U = {
  loading: [[0.40, 0], [0.80, 5], [1.20, 10], [1.60, 14], [2.00, 16]],
  unloading: [[2.00, 16], [1.60, 14], [1.20, 10], [0.80, 5], [0.40, 0]],
} as const;
const modes = ['reading', 'strip', 'path', 'set'] as const;
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, a + ' versus ' + b);

test('the sealed trace cannot even inspect a stale return; only recorded values in speech', () => {
  for (const { loading } of [T, U]) for (const emphasis of modes) for (const [index] of loading.entries()) {
    const props = { loading, index, leg: 'load', emphasis } as const;
    const sealed = wireTrace(props)!;
    assert.deepEqual(wireTrace({ ...props, get unloading(): never { throw Error('unsealed'); } }), sealed);
    assert.equal(sealed.unloading, null);
    assert.equal(sealed.zeros, null);
    assert.doesNotMatch(sealed.label, /return|unload|final|set\b|recover|0\.80 mm at 0/i);
  }
});

test('both acquisition orders: raw selection, neighbouring endpoints and no conclusions', () => {
  for (const data of [T, U]) for (const leg of ['load', 'return'] as const) {
    const readings = leg === 'load' ? data.loading : data.unloading;
    for (const [index, [x, f]] of readings.entries()) for (const emphasis of modes) {
      const t = wireTrace({ ...data, leg, index, emphasis })!;
      assert.equal(t.leg, leg);
      assert.equal(t.index, index);
      assert.deepEqual(t.point, [x, f]);
      assert.match(t.label, leg === 'load' ? /^Loading\./ : /^Return\./);
      assert.ok(t.label.includes(x.toFixed(2) + ' millimetres'));
      assert.ok(t.label.includes(f + ' newtons'));
      assert.doesNotMatch(t.label, /elastic|plastic|residual|gradient|modulus|work|loss|permanent|mJ|GPa|energy|area/i);
      if (emphasis === 'strip' && index > 0) {
        const [u, g] = readings[index - 1];
        assert.deepEqual(t.strip, [[u, 0], [u, g], [x, f], [x, 0]]);
        assert.ok(t.label.includes(u.toFixed(2) + ' millimetres at ' + g + ' newtons'));
      } else {
        assert.equal(t.strip, null);
        if (leg === 'return' && emphasis === 'reading') {
          assert.ok(t.label.includes('Reading ' + (index + 1) + '.'));
          assert.deepEqual(t.unloading, readings.slice(0, index + 1));
        } else assert.ok(t.label.includes('Reading ' + (index + 1) + ' of ' + readings.length));
      }
      if (leg !== 'return' || emphasis !== 'set') assert.equal(t.zeros, null);
    }
  }
});

test('a changing future cannot affect anything while stepping off the load', () => {
  const secondRun = [[2.20, 28], [1.50, 14], [1.10, 4], [0.20, 0]] as const;
  for (const index of [0, 1]) {
    const props = { ...T, index, leg: 'return', emphasis: 'reading' } as const;
    const measured = wireTrace(props)!;
    assert.deepEqual(measured, wireTrace({ ...props, unloading: secondRun }));
    assert.doesNotMatch(measured.label, /of \d|0\.80|1\.10/);
  }
  // A stale final loading position must not skip straight to the end of a shorter return.
  const release = { ...T, leg: 'return', emphasis: 'reading' } as const;
  assert.deepEqual(wireTrace({ ...release, index: 4 }), wireTrace({ ...release, index: 0 }));
});

test('the dial origin stays at 0, the apex stays fixed, and the return is never nudged apart', () => {
  for (const width of [239, 272, 342]) for (const line of [19, 28]) {
    const { x, y, left, bottom, right, top } = wireScale(T.loading, width, line);
    near(x(0), left);
    near(y(0), bottom);
    assert.ok(x(0.20) > left && x(2.20) <= right && right < width);
    assert.ok(y(28) >= top && y(28) < y(0));
    const gradient = ([a, b]: WireReading, [c, d]: WireReading) => (y(d) - y(b)) / (x(c) - x(a));
    near(gradient(T.loading[0], T.loading[2]), gradient(T.unloading[0], T.unloading[2]));
    const u = wireScale(U.loading, width, line);
    const position = ([a, b]: WireReading) => [u.x(a), u.y(b)];
    assert.deepEqual(U.loading.map(position), U.unloading.map(position).reverse());
  }
});

test('independent shoelace check of each drawn strip, including a descending, uneven last interval', () => {
  const cases = [
    { ...T, areas: [[2.5, 7.5, 11.5, 13.5], [14.7, 4.9]] },
    { ...U, areas: [[1, 3, 4.8, 6], [6, 4.8, 3, 1]] },
    { loading: [[0.30, 0], [1.05, 18], [7.05, 30]], unloading: [[7.05, 30], [6.30, 12], [5.80, 0]],
      areas: [[6.75, 144], [15.75, 3]] },
  ] as const;
  for (const { loading, unloading, areas } of cases) for (const leg of ['load', 'return'] as const) {
    const { x, y } = wireScale(loading, 255, 19);
    for (const [i, expected] of areas[leg === 'load' ? 0 : 1].entries()) {
      const corners = wireTrace({ loading, unloading, leg, index: i + 1, emphasis: 'strip' })!.strip!;
      const twice = corners.reduce((sum, [a, b], j) => {
        const [c, d] = corners[(j + 1) % corners.length];
        return sum + x(a) * y(d) - x(c) * y(b);
      }, 0);
      near(twice / (2 * (x(1) - x(0)) * (y(0) - y(1))), leg === 'load' ? expected : -expected);
    }
  }
});

test('only actual zero-force readings, including a coincident pair on a non-retracing loop', () => {
  const set = { leg: 'return', index: 2, emphasis: 'set' } as const;
  const t = wireTrace({ ...T, ...set })!;
  assert.deepEqual(t.zeros, [0.20, 0.80]);
  assert.match(t.label, /start 0\.20.*end 0\.80/i);
  assert.doesNotMatch(t.label, /0\.60/);
  for (const data of [U, { loading: U.loading, unloading: [[2, 16], [1.2, 4], [0.4, 0]] as const }]) {
    const u = wireTrace({ ...data, ...set })!;
    assert.deepEqual(u.zeros, [0.40]);
    assert.match(u.label, /start and end 0\.40/i);
  }
});

test('malformed leg fails closed, selection uses the active length, invalid records cannot be plotted', () => {
  const props: WireTraceProps = { loading: T.loading, leg: 'return', index: 8, emphasis: 'strip' };
  const neutral = wireTrace({ ...props, index: 0, leg: 'load', emphasis: 'reading' });
  for (const unloading of [undefined, [], [[2.2, 28]], U.unloading, [[2.2, 28], [1.5, 14]],
    [[2.2, 28], [1.5, NaN], [0.8, 0]], [[2.2, 28], [3, 2], [0.8, 0]]] as const) {
    assert.deepEqual(wireTrace({ ...props, unloading }), neutral);
  }
  assert.equal(wireTrace({ ...props, unloading: T.unloading })!.index, 2);
  assert.equal(wireTrace({ ...props, unloading: [[2.2, 28], [0.8, 0]] })!.index, 1);
  for (const index of [-1, 0.5, NaN, Infinity]) assert.equal(wireTrace({ ...T, ...props, index })!.index, 0);
  for (const loading of [[], [[0, 0]], [[0, 1], [1, 2]], [[0, 0], [0, 1]], [[0, 0], [1, Infinity]]] as const) {
    assert.equal(wireTrace({ ...props, loading }), null);
  }
});
