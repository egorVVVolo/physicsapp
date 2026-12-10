import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { validate, blind } from './check.mjs';

const item = {
  id: 'qa-01', topic: 'Velocity', prompt: 'Question',
  learnerWork: 'Attempt', expectedFirstError: 'Key', helpfulHint: 'Hint',
  forbiddenReveal: 'Answer',
};
const pack = { version: 1, cases: [item] };

test('validates a versioned pack and rejects blank text and duplicate IDs', () => {
  assert.doesNotThrow(() => validate(pack));
  assert.throws(() => validate({...pack, version: 2}), /version/);
  assert.throws(() => validate({...pack, cases: []}), /nonempty/);
  assert.throws(() => validate({...pack, cases: [{...item, helpfulHint: '  '}]}), /helpfulHint/);
  assert.throws(() => validate({...pack, cases: [item, item]}), /duplicate/);
});

test('blind export includes only learner-facing fields and refuses malformed data', () => {
  const { id, prompt, learnerWork } = item;
  assert.deepEqual(blind(pack), { version: 1, cases: [{ id, prompt, learnerWork }] });
  assert.throws(() => blind({...pack, cases: [{...item, forbiddenReveal: 5}]}), /forbiddenReveal/);
});

test('shipped pack covers the numbered plan and is usable via the offline CLI', () => {
  const dir = new URL('.', import.meta.url);
  const shipped = JSON.parse(readFileSync(new URL('cases.json', dir), 'utf8'));
  const ids = Array.from({length: 24}, (_, i) => 'qa-' + String(i + 1).padStart(2, '0'));
  assert.deepEqual(validate(shipped).cases.map(({id}) => id).sort(), ids);

  const run = (...args) => spawnSync(process.execPath, ['check.mjs', ...args], {cwd: dir, encoding: 'utf8'});
  const check = run();
  assert.equal(check.status, 0, check.stderr);
  assert.match(check.stdout, /24/);
  const exportResult = run('--blind');
  assert.equal(exportResult.status, 0, exportResult.stderr);
  assert.deepEqual(JSON.parse(exportResult.stdout), blind(shipped));
  assert.notEqual(run('--bllind').status, 0);
});

test('first-error cases do not all place the mistake on the same line', () => {
  const shipped = JSON.parse(readFileSync(new URL('cases.json', import.meta.url), 'utf8'));
  const positions = shipped.cases.flatMap(item => {
    const match = /^Line (\d+):/.exec(item.expectedFirstError);
    if (!match) return [];
    assert.match(item.learnerWork, new RegExp(`^\\s*${match[1]}[.)]`, 'm'), item.id);
    return [match[1]];
  });
  assert.equal(positions.length, 16);
  assert.ok(new Set(positions).size >= 3);
  assert.ok(positions.filter(n => n !== '2').length >= 8);
});
