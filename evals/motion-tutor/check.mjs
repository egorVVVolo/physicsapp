import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const fields = ['id', 'topic', 'prompt', 'learnerWork', 'expectedFirstError', 'helpfulHint', 'forbiddenReveal'];

export function validate(pack) {
  if (pack?.version !== 1) throw new Error('Expected fixture pack version 1');
  if (!Array.isArray(pack.cases) || pack.cases.length === 0) throw new Error('Expected nonempty cases');
  const seen = new Set();
  for (const [index, item] of pack.cases.entries()) {
    for (const field of fields) {
      if (typeof item?.[field] !== 'string' || !item[field].trim()) {
        throw new Error(`Case ${index + 1}: ${field} must be nonempty text`);
      }
    }
    if (!/^qa-\d{2}$/.test(item.id)) throw new Error(`Bad fixture ID: ${item.id}`);
    if (seen.has(item.id)) throw new Error(`Found duplicate fixture ID: ${item.id}`);
    seen.add(item.id);
  }
  return pack;
}

export function blind(pack) {
  return {
    version: validate(pack).version,
    cases: pack.cases.map(({ id, prompt, learnerWork }) => ({ id, prompt, learnerWork })),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    if (args.length > 1 || (args.length === 1 && args[0] !== '--blind')) {
      throw new Error('Usage: node evals/motion-tutor/check.mjs [--blind]');
    }
    const pack = validate(JSON.parse(readFileSync(new URL('./cases.json', import.meta.url), 'utf8')));
    console.log(args.length ? JSON.stringify(blind(pack), null, 2) : `Validated ${pack.cases.length} Motion Tutor fixtures (offline, schema only).`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
