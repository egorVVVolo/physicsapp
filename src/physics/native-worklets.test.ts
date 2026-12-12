// A worklet runs in a separate JS realm, not beside the module constants.
// In a parameter default, e.g. setup = tugExample, a captured value is read
// *before* Worklets unpacks this.__closure. The browser never exercises that.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const fromTest = createRequire(import.meta.url);
const { transformFileSync } = fromTest('@babel/core');

type Compiled = ((...args: unknown[]) => unknown) & {
  __initData: { code: string };
  __closure?: unknown[];
};

function compile(module: string): Record<string, Compiled> {
  const filename = fromTest.resolve('./' + module + '.ts');
  const { code } = transformFileSync(filename, {
    babelrc: false, configFile: false,
    plugins: ['react-native-worklets/plugin', '@babel/plugin-transform-modules-commonjs'],
    presets: ['@babel/preset-typescript'],
  });
  const exports = {};
  runInNewContext(code, { exports, require: createRequire(filename), global: { Error } }, { filename });
  return exports;
}

// Match the installed plugin and native valueUnpacker: evaluate only the
// serialized code, then bind the values it carried, including nested worklets.
function unpack(fn: Compiled): (...args: unknown[]) => unknown {
  assert.ok(fn.__initData?.code, 'expected a serialized worklet');
  const closure = fn.__closure?.map(value => typeof value === 'function' ? unpack(value as Compiled) : value);
  return runInNewContext(fn.__initData.code).bind({ __closure: closure });
}

const samples: Record<string, Record<string, unknown[]>> = {
  'acceleration-lesson': { accelerationSample: [0], accelerationAreas: [3] },
  'relative-motion': { frameSample: [1, 'carriage'] },
  'vector-lesson': { buildVectorRoute: [{ east: 3, north: 0 }, { east: 0, north: 4 }] },
  projectile: { projectilePosition: [0.2, { u: 5, h: 2, angle: 30 }], projectileVelocity: [1, { u: 10, h: 0, angle: 60 }] },
  dynamics: {
    weight: [60], normalInLift: [75, -2], scaleKg: [98.1],
    connectedAcceleration: [0.4, 0.1], stringTension: [0.4, 0.1], pulleyRun: [0.3, 0.4, 0.1, 0.5],
  },
  drag: {
    terminalVelocity: [0.1, 0.02], dragConstantFor: [1, 10], dragAcceleration: [20, 40],
    fallFromRest: [2, 10], skydive: [4, { vt1: 50, vt2: 8, open: 3, inflate: 2 }],
  },
};

for (const [module, cases] of Object.entries(samples)) {
  const exports = compile(module);
  for (const [name, args] of Object.entries(cases)) {
    test(name + ': native worklet can use the same defaults as the JS lesson', () => {
      const expected = exports[name](...args);
      const actual = unpack(exports[name])(...args);
      assert.deepEqual(structuredClone(actual), structuredClone(expected));
    });
  }
}
