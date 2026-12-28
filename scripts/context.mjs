// Look up roadmap entries directly in the working tree. No generated index.
import { readFileSync } from 'node:fs';

const files = {
  US: 'stories.md',
  D: 'decisions/together/README.md',
  L: 'specs/lessons.md',
  steps: 'specs/inventory.md',
};

function lookup(id) {
  const task = /^(\d+)\.\d+$/.exec(id);
  const key = /^(US|D|L)\d+$/.exec(id)?.[1];
  const steps = /^steps:L\d+$/.test(id);
  const file = task ? 'stages/' + task[1].padStart(2, '0') + '.md' : files[steps ? 'steps' : key];
  if (!file) return;
  const path = 'docs/roadmap/' + file;
  const lines = readFileSync(new URL('../' + path, import.meta.url), 'utf8').split('\n');
  const label = steps ? id.slice(6) : id;
  const start = lines.findIndex(line => task
    ? line.startsWith('| ' + label + ' |')
    : /^## /.test(line) && line.split(/\s+/)[1] === label);
  if (start < 0) return;
  let end = start + 1;
  if (!task) while (end < lines.length && !/^#{1,2} /.test(lines[end])) end++;
  return path + ':' + (start + 1) + '\n' + lines.slice(start, end).join('\n').trimEnd();
}

const ids = new Set(process.argv.slice(2));
if (!ids.size) {
  console.error('Usage: node scripts/context.mjs 2.01 US02 D03 L15 steps:L15');
  process.exitCode = 1;
}
let remaining = 6000;
for (const id of ids) {
  let block;
  try {
    block = lookup(id);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (!block) {
    console.error('No roadmap entry for ' + id);
    process.exitCode = 1;
  } else if (block.length + 1 > remaining) {
    console.error('Output limit reached. Read separately from ' + block.split('\n')[0] + ' (' + id + ').');
    process.exitCode = 1;
    break;
  } else {
    console.log(block);
    remaining -= block.length + 1;
  }
}
