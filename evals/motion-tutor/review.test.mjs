import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = new URL('.', import.meta.url);
const cli = (args, value) => spawnSync(process.execPath, ['review.mjs', ...args], {cwd: dir, encoding:'utf8', input: JSON.stringify(value)});
const parse = result => { assert.equal(result.status, 0, result.stderr); return JSON.parse(result.stdout); };
const template = () => parse(cli(['template', 'candidate-v1', 'rater-a']));
const mark = (row, marks = {physics:1, evidence:1, boundary:1, nextStep:1}) =>
  ({...row, status:'scored', marks, critical:false, reason: Object.values(marks).includes(0) ? 'No concrete next step.' : ''});

test('template gives a blank, key-free review and counts all cases as pending', () => {
  const draft = template();
  assert.equal(draft.rows.length, 24);
  assert.deepEqual(Object.keys(draft.rows[0]).sort(), ['critical','id','marks','reason','status']);
  const report = parse(cli(['summary'], draft));
  assert.equal(report.pending.length, 24);
  assert.equal(report.complete, false);
  assert.equal(report.passed, 0);
});

test('summary separates weak hints, critical failures, disputed cases and missing reviews', () => {
  const draft = template();
  draft.rows[0] = mark(draft.rows[0]);
  draft.rows[1] = mark(draft.rows[1], {physics:1, evidence:1, boundary:1, nextStep:0});
  draft.rows[2] = {...mark(draft.rows[2], {physics:0, evidence:1, boundary:1, nextStep:1}), reason:'Sign contradicts the stated axis.'};
  draft.rows[3] = {...draft.rows[3], status:'disputed', reason:'Key needs revision.'};
  const summary = parse(cli(['summary'], draft));
  assert.equal(summary.passed, 1);
  assert.equal(summary.scored, 3);
  assert.deepEqual(summary.critical, ['qa-03']);
  assert.deepEqual(summary.disputed, ['qa-04']);
  assert.equal(summary.pending.length, 20);
  assert.deepEqual(summary.marks, {physics:2,evidence:3,boundary:3,nextStep:2});
  assert.equal(summary.complete, false);
});

test('a summary detects full review without declaring pilot readiness', () => {
  const draft = template();
  draft.rows = draft.rows.map(row => mark(row));
  const summary = parse(cli(['summary'], draft));
  assert.equal(summary.complete, true);
  assert.equal(summary.passed, 24);
  assert.equal('releaseApproved' in summary, false);
});

test('summary rejects duplicate ids and unexplained or nonbinary marks', () => {
  const draft = template();
  assert.notEqual(cli(['summary'], {...draft, rows:[...draft.rows.slice(1), draft.rows[1]]}).status, 0);
  assert.notEqual(cli(['summary'], {...draft, rows:draft.rows.slice(1)}).status, 0);
  draft.rows[0] = {...mark(draft.rows[0]), marks:{physics:2,evidence:1,boundary:1,nextStep:1}};
  assert.notEqual(cli(['summary'], draft).status, 0);
  draft.rows[0] = {...mark(draft.rows[0]), marks:{physics:1,evidence:1,boundary:0,nextStep:1}};
  assert.notEqual(cli(['summary'], draft).status, 0);
});

function repliesFile(t, first = 'A synthetic first reply.') {
  const d = mkdtempSync(join(tmpdir(), 'motion-replies-'));
  t.after(() => rmSync(d, { recursive:true, force:true }));
  const file = join(d, 'replies.json');
  writeFileSync(file, JSON.stringify({version:1,replies:template().rows.map(({id},i) =>
    ({id,reply:i === 0 ? first : 'Another synthetic reply.'}))}));
  return file;
}
const fromReplies = (file, rater) => parse(cli(['template','candidate-v1',rater,'--replies',file]));

test('two raters compare without replacing scores or treating pending as agreement', t => {
  const file = repliesFile(t);
  const a = fromReplies(file, 'rater-a');
  const b = fromReplies(file, 'rater-b');
  a.rows[0] = mark(a.rows[0]); b.rows[0] = mark(b.rows[0]);
  a.rows[1] = mark(a.rows[1]); b.rows[1] = mark(b.rows[1], {physics:1,evidence:1,boundary:1,nextStep:0});
  a.rows[2] = mark(a.rows[2]); b.rows[2] = {...b.rows[2],status:'disputed',reason:'The prompt is missing a label.'};
  const comparison = parse(cli(['compare'], [a, b]));
  assert.deepEqual(comparison.agreed, ['qa-01']);
  assert.deepEqual(comparison.disagreements, [{id:'qa-02',fields:['nextStep']}]);
  assert.deepEqual(comparison.disputed, ['qa-03']);
  assert.equal(comparison.pending.length, 21);
  assert.notEqual(cli(['compare'], [a, a]).status, 0);
  assert.notEqual(cli(['compare'], [a, {...b,candidate:'other'}]).status, 0);
  assert.notEqual(cli(['summary'], {...b, caseDigest:'stale'}).status, 0);
});

test('review records reject extra fields rather than accepting raw text alongside the rubric', () => {
  const draft = template();
  assert.notEqual(cli(['summary'], {...draft, transcript:'unscoped text'}).status, 0);
  draft.rows[0].rawReply = 'unscoped text';
  assert.notEqual(cli(['summary'], draft).status, 0);
});


test('comparison refuses different first replies even if the candidate label matches', t => {
  const file = repliesFile(t);
  const a = fromReplies(file, 'rater-a');
  const b = fromReplies(repliesFile(t, 'A revised answer, not the first one.'), 'rater-b');
  const error = cli(['compare'], [a, b]);
  assert.notEqual(error.status, 0);
  assert.match(error.stderr, /same frozen first replies/);
  assert.notEqual(cli(['compare'], [a, {...template(), rater:'rater-b'}]).status, 0);
  writeFileSync(file, JSON.stringify({version:1,replies:[{id:'qa-01',reply:'Only one answer.'}]}));
  assert.notEqual(cli(['template','candidate-v1','rater-b','--replies',file]).status, 0);
});
