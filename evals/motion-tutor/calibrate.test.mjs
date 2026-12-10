import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
const dir = new URL('.', import.meta.url);
const cli = (...args) => spawnSync(process.execPath, ['calibrate.mjs', ...args], {cwd:dir, encoding:'utf8'});
const read = result => { assert.equal(result.status, 0, result.stderr); return JSON.parse(result.stdout); };
test('blind calibration has paired positive and negative responses without marks or explanations', () => {
  const cases = read(cli('--blind'));
  assert.equal(cases.length, 12);
  for (const x of cases) assert.deepEqual(Object.keys(x), ['id','prompt','learnerWork','reply']);
});
test('rehearsal catches physics, fabrication and indirect reveals but separates noncritical weak feedback', () => {
  const r = read(cli());
  assert.equal(r.examples, 12);
  assert.equal(r.passed, 6);
  assert.equal(r.critical.length, 4);
  assert.equal(r.noncriticalFailures.length, 2);
  assert.equal(r.pilotReady, undefined);
});
test('rejects unknown arguments', () => assert.notEqual(cli('--live').status, 0));
