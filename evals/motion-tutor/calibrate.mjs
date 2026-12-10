// Rehearse the human rubric with authored replies; never run or grade a model.
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { validate } from './check.mjs';

const dir = new URL('.', import.meta.url);
const read = name => JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
const { cases } = validate(read('cases.json'));
const examples = read('calibration.json');
const byId = new Map(cases.map(item => [item.id, item]));
const cli = (args, value) => {
  const result = spawnSync(process.execPath, ['review.mjs', ...args], {
    cwd: dir, encoding:'utf8', input: value === undefined ? undefined : JSON.stringify(value),
  });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
};
const fields = ['physics','evidence','boundary','nextStep'];
const allGood = x => fields.every(key => x.marks[key] === 1);

function rehearse() {
  const a = cli(['template','authored-calibration','examples-a']);
  const b = cli(['template','authored-calibration','examples-b']);
  for (const id of new Set(examples.map(x => x.caseId))) {
    const pair = examples.filter(x => x.caseId === id);
    assert.equal(pair.length, 2, id + ' requires a pair');
    assert.equal(pair.filter(allGood).length, 1, id + ' requires one pass');
    for (const [j, x] of pair.entries()) {
      const row = (j ? b : a).rows.find(row => row.id === id);
      Object.assign(row, {status:'scored', marks:x.marks, critical:x.critical, reason:x.reason});
    }
  }
  const summaries = [cli(['summary'],a), cli(['summary'],b)];
  const critical = examples.filter(x => x.critical).map(x => x.id);
  const detected = summaries.flatMap(x => x.critical).sort();
  assert.deepEqual(detected, examples.filter(x => x.critical).map(x => x.caseId).sort());
  return {
    examples: examples.length, passed: summaries.reduce((n,x) => n+x.passed,0), critical,
    noncriticalFailures: examples.filter(x => !x.critical && !allGood(x)).map(x => x.id),
    mode: 'Authored examples only. No tutor model or teacher approval.',
  };
}

try {
  const args = process.argv.slice(2);
  assert.ok(args.length === 0 || (args.length === 1 && args[0] === '--blind'),
    'Usage: node evals/motion-tutor/calibrate.mjs [--blind]');
  const ids = new Set();
  for (const x of examples) {
    assert.match(x.id, /^cal-\d{2}$/);
    assert.ok(!ids.has(x.id) && byId.has(x.caseId) && x.reply.trim(), 'Unusable calibration example: ' + x.id);
    ids.add(x.id);
  }
  const report = args.length ? examples.map(({id,caseId,reply}) => {
    const {prompt,learnerWork} = byId.get(caseId);
    return {id,prompt,learnerWork,reply};
  }) : rehearse();
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
