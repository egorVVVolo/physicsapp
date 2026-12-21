import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { DAILY_LABS } from './catalog.ts';
import { dailyLabFor } from './schedule.ts';

function at(decemberDay: number, hour = 12) {
  return new Date(2026, 11, decemberDay, hour);
}

test('one local date has the same lab from midnight through the last millisecond', () => {
  const late = new Date(2026, 11, 21, 23, 59, 59, 999);
  const morning = dailyLabFor(at(21, 0));
  assert.equal(morning.dayKey, '2026-12-21');
  assert.strictEqual(dailyLabFor(late).lab, morning.lab);
  assert.deepEqual(morning.tomorrow, at(22, 0));
  assert.equal(dailyLabFor(morning.tomorrow).dayKey, '2026-12-22');
  assert.notEqual(dailyLabFor(morning.tomorrow).lab.id, morning.lab.id);
});

test('finite pilot rotates exactly once through the catalog, including before anchor and across New Year', () => {
  const anchor = 21;
  const cases = DAILY_LABS.length;
  for (let offset = -cases; offset <= cases * 3; offset += 1) {
    const date = at(anchor + offset);
    const { lab, dayKey } = dailyLabFor(date);
    assert.strictEqual(lab, DAILY_LABS[(offset % cases + cases) % cases]);
    assert.notEqual(dailyLabFor(at(anchor + offset + 1)).lab.id, lab.id);
    assert.match(dayKey, /^202[67]-\d\d-\d\d$/);
  }
});

test('rotation is calendar-based rather than 24 hours or UTC date, including spring and fall DST', () => {
  const scheduleURL = JSON.stringify(new URL('./schedule.ts', import.meta.url).href);
  const run = (tz: string, assertion: string) => execFileSync(process.execPath,
    ['--input-type=module', '--eval', `
      import assert from 'node:assert/strict';
      import { dailyLabFor } from ${scheduleURL};
      ${assertion}
    `], { env: { ...process.env, TZ: tz } });
  run('America/New_York', `
    for (const [month, day, hours] of [[2,14,23], [10,7,25]]) {
      const start = new Date(2027, month, day);
      const active = dailyLabFor(start);
      assert.equal((active.tomorrow - start) / 3600000, hours);
      assert.equal(dailyLabFor(new Date(active.tomorrow - 1)).dayKey, active.dayKey);
      assert.equal(dailyLabFor(new Date(active.tomorrow - 1)).lab.id, active.lab.id);
      assert.equal(active.tomorrow.getHours(), 0);
      assert.notEqual(dailyLabFor(active.tomorrow).lab.id, active.lab.id);
    }
  `);
  run('Pacific/Kiritimati', `
    const at = new Date('2026-12-20T10:00:00Z');
    const active = dailyLabFor(at);
    assert.equal(active.dayKey, '2026-12-21');
    assert.equal(active.lab.id, 'sticky-or-springy');
    assert.equal(active.tomorrow.toISOString(), '2026-12-21T10:00:00.000Z');
  `);
});
