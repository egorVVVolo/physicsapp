import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const run = (command, ...args) => spawnSync(command, args, { encoding: 'utf8' });

test('entry points stay small and handoff links resolve', () => {
  for (const [file, bytes] of [['AGENTS.md', 3200], ['CURRENT.md', 3500]]) {
    const text = readFileSync(file, 'utf8');
    assert.ok(Buffer.byteLength(text) <= bytes, file + ' exceeds its byte budget. Move detail to linked docs.');
    for (const [, path] of text.matchAll(/\]\(([^)#]+)(?:#[^)]*)?\)/g)) {
      if (!/^https?:/.test(path)) assert.ok(existsSync(path), file + ' links to missing ' + path);
    }
    if (file === 'CURRENT.md') assert.match(text, /^Verified code: [a-f0-9]{7,40}$/m);
  }
});

test('roadmap queries match exact IDs once and signal missing entries or overflow', () => {
  const query = (...ids) => run(process.execPath, 'scripts/context.mjs', ...ids);
  const result = query('2.01', 'US02', 'US02', 'D03', 'L15', 'steps:L15');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.match(/^docs\//gm).length, 5);
  assert.doesNotMatch(result.stdout, /^## (US03|D04|L16) |^\| 2\.02 /m);
  assert.equal(query('US0').status, 1);
  const large = query(...Array.from({ length: 10 }, (_, i) => 'steps:L' + (10 + i)));
  assert.equal(large.status, 1);
  assert.match(large.stderr, /Output limit/);
  assert.ok(large.stdout.length <= 6000);
});

test('quiet mode surfaces a late failure and preserves nonzero status', t => {
  const dir = mkdtempSync(join(tmpdir(), 'quiet-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'late.test.mjs');
  writeFileSync(file, "import test from 'node:test';\nconsole.log('x'.repeat(5000));\ntest('late failure', () => { throw Error('diagnostic marker'); });");
  const result = spawnSync('sh', ['scripts/check-quiet.sh', file], {
    encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: undefined, TMPDIR: dir },
  });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /diagnostic marker/);
  assert.ok(result.stdout.length < 2100);
});
