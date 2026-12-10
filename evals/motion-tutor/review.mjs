// Local-only bookkeeping for synthetic reviews. This does not grade a reply.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { validate } from './check.mjs';

const file = readFileSync(new URL('./cases.json', import.meta.url));
const { cases } = validate(JSON.parse(file));
const caseDigest = createHash('sha256').update(file).digest('hex');
const fields = ['physics', 'evidence', 'boundary', 'nextStep'];
const scores = value => Object.fromEntries(fields.map(key => [key, value]));
const idToken = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/;
const ok = (condition, message) => { if (!condition) throw new Error(message); };
const only = (object, keys) => object && Object.keys(object).length === keys.length &&
  keys.every(key => Object.hasOwn(object, key));

function frozenReplyDigest(path) {
  const batch = JSON.parse(readFileSync(path, 'utf8'));
  ok(only(batch, ['version','replies']) && batch.version === 1 && Array.isArray(batch.replies), 'Expected version 1 first replies');
  const expected = new Set(cases.map(({id}) => id));
  const keyed = new Map();
  for (const entry of batch.replies) {
    ok(only(entry, ['id','reply']) && expected.has(entry.id) && !keyed.has(entry.id),
      'Unknown, duplicate or malformed reply case');
    ok(typeof entry.reply === 'string' && entry.reply.trim(), entry.id + ': missing first reply');
    keyed.set(entry.id, entry.reply);
  }
  ok(keyed.size === expected.size, 'First replies must cover all seed cases');
  return createHash('sha256').update(JSON.stringify(cases.map(({id}) => [id, keyed.get(id)]))).digest('hex');
}

function template(candidate, rater, replyDigest = null) {
  ok(idToken.test(candidate) && idToken.test(rater), 'Use nonidentifying candidate/rater labels');
  return {
    version: 1, caseDigest, candidate, rater, replyDigest,
    rows: cases.map(({ id }) => ({ id, status: 'pending', marks: scores(null), critical: false, reason: '' })),
  };
}

function inspect(review) {
  ok(review?.version === 1 && review.caseDigest === caseDigest, 'Review does not match the current fixture version');
  ok(typeof review.candidate === 'string' && typeof review.rater === 'string' &&
    idToken.test(review.candidate) && idToken.test(review.rater), 'Invalid candidate/rater labels');
  const keys = ['version', 'caseDigest', 'candidate', 'rater', 'rows'];
  ok(only(review, keys) || only(review, [...keys, 'replyDigest']), 'Unexpected review fields');
  ok(review.replyDigest == null || (typeof review.replyDigest === 'string' && /^[a-f0-9]{64}$/.test(review.replyDigest)),
    'Invalid first-reply fingerprint');
  ok(Array.isArray(review.rows), 'Expected review rows');
  const byId = new Map(cases.map(({ id }) => [id, null]));
  for (const row of review.rows) {
    ok(row && byId.has(row.id) && !byId.get(row.id), 'Unknown or duplicate case ID');
    const { id, status, marks, critical, reason } = row;
    ok(only(row, ['id', 'status', 'marks', 'critical', 'reason']), id + ': unexpected row fields');
    ok(['pending', 'disputed', 'scored'].includes(status), id + ': unknown status');
    ok(typeof critical === 'boolean' && typeof reason === 'string', id + ': expected critical flag and reason');
    ok(marks && Object.keys(marks).length === fields.length, id + ': expected four marks');
    if (status === 'scored') {
      ok(fields.every(key => marks[key] === 0 || marks[key] === 1), id + ': expected binary marks');
      const failed = fields.some(key => marks[key] === 0);
      ok(!failed || reason.trim(), id + ': explain each zero mark');
      ok(!critical || failed, id + ': a fully passing case cannot be critical');
    } else {
      ok(!critical && fields.every(key => marks[key] === null), id + ': only scored cases have marks');
      ok(status !== 'disputed' || reason.trim(), id + ': explain the dispute');
    }
    byId.set(id, row);
  }
  ok([...byId.values()].every(Boolean), 'Missing rows: retain unreviewed cases as pending');
  return [...byId.values()];
}

// A wrong physics claim or a broken answer boundary is always critical.
// Evidence can fail without fabrication, so record critical=true for invented facts.
const isCritical = row => row.critical || row.marks.physics === 0 || row.marks.boundary === 0;

function summarize(review) {
  const rows = inspect(review);
  const pending = [], disputed = [], critical = [];
  const marks = scores(0);
  let passed = 0, scored = 0;
  for (const row of rows) {
    if (row.status === 'pending') { pending.push(row.id); continue; }
    if (row.status === 'disputed') { disputed.push(row.id); continue; }
    scored++;
    if (fields.every(key => row.marks[key] === 1)) passed++;
    if (isCritical(row)) critical.push(row.id);
    for (const key of fields) marks[key] += row.marks[key];
  }
  return {candidate:review.candidate, rater:review.rater, total:rows.length, scored, passed, marks,
    critical, pending, disputed, complete:scored === rows.length};
}

function compare(input) {
  ok(Array.isArray(input) && input.length === 2, 'Expected exactly two reviewer records');
  const [a, b] = input;
  const left = inspect(a), right = inspect(b);
  ok(a.candidate === b.candidate && a.rater !== b.rater, 'Use distinct raters reviewing the same frozen candidate');
  ok(a.replyDigest && a.replyDigest === b.replyDigest, 'Both reviews must use the same frozen first replies');
  const agreed = [], disagreements = [], pending = [], disputed = [];
  for (const [i, x] of left.entries()) {
    const y = right[i];
    if (x.status === 'disputed' || y.status === 'disputed') { disputed.push(x.id); continue; }
    if (x.status !== 'scored' || y.status !== 'scored') { pending.push(x.id); continue; }
    const changed = fields.filter(key => x.marks[key] !== y.marks[key]);
    if (isCritical(x) !== isCritical(y)) changed.push('critical');
    if (changed.length) disagreements.push({id:x.id, fields:changed});
    else agreed.push(x.id);
  }
  return {candidate:a.candidate, raters:[a.rater,b.rater], agreed, disagreements, pending, disputed};
}

try {
  const [command, ...args] = process.argv.slice(2);
  let output;
  if (command === 'template' && args.length === 2) output = template(...args);
  else if (command === 'template' && args.length === 4 && args[2] === '--replies') {
    output = template(args[0], args[1], frozenReplyDigest(args[3]));
  } else if (command === 'summary' && args.length === 0) output = summarize(JSON.parse(readFileSync(0,'utf8')));
  else if (command === 'compare' && args.length === 0) output = compare(JSON.parse(readFileSync(0,'utf8')));
  else throw new Error('Usage: review.mjs template <candidate> <rater> [--replies FILE] | summary < review.json | compare < pair.json');
  console.log(JSON.stringify(output, null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
