import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appIcon, appIconMono, iconColors, mark, stamp } from './brand.ts';
import { illustration, illustrationNames } from './illustrations.ts';
import { hasLessonIcon, lessonIcon, lessonTile } from './lessonIcons.ts';
import { levelObject, object, objectNames, puck } from './objects.ts';
import { uiIcon, uiIconBodies, type UiIconName } from './uiIcons.ts';
import { STACK_MAX, levelColumns, streakStack } from './progress3d.ts';
import { courseCradle } from './courseCradle.ts';
import { puckArt } from './puck.ts';
import { drawnLessons, lessonArt, lessonFlight } from './lessons/index.ts';
import { FLIGHT, flightPoint, motionDrawings, projectilesNoBall } from './lessons/motion.ts';
import { course } from '../content/course.ts';
import { courseBlue, darkSolidTones, levelPalette, puckTones, reward, solidTones, soonGrey } from '../theme/tokens.ts';

/** Every tag that opens also closes, and nothing was left undefined by a missing colour or number. */
function wellFormed(xml: string, what: string) {
  assert.ok(xml.startsWith('<svg ') && xml.endsWith('</svg>'), `${what}: is one svg document`);
  assert.ok(!/undefined|NaN|\[object/.test(xml), `${what}: has no undefined, NaN or object in it`);
  const stack: string[] = [];
  for (const m of xml.matchAll(/<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g)) {
    if (m[4]) continue;
    if (m[1]) assert.equal(stack.pop(), m[2], `${what}: </${m[2]}> closes the tag that is open`);
    else stack.push(m[2]);
  }
  assert.deepEqual(stack, [], `${what}: every tag is closed`);
}

test('every lesson of the course has its own icon', () => {
  for (const lv of course.levels)
    for (const x of lv.lessons) {
      assert.ok(hasLessonIcon(x.id), `${x.id} has an icon in src/art/lessonIcons.ts`);
      wellFormed(lessonIcon(x.id, lv.id), `icon ${x.id}`);
      wellFormed(lessonTile(x.id, lv.id, levelPalette[lv.id]), `tile ${x.id}`);
    }
});

test('every level has a colour and an object', () => {
  for (const lv of course.levels) {
    assert.ok(levelPalette[lv.id], `${lv.id} has a colour in levelPalette`);
    assert.ok(levelObject[lv.id], `${lv.id} has an object`);
    wellFormed(object(levelObject[lv.id], levelPalette[lv.id], reward), `object of ${lv.id}`);
    for (const s of ['done', 'current', 'open'] as const) wellFormed(puck(levelPalette[lv.id], s), `puck ${lv.id} ${s}`);
  }
});

test('all art is well-formed SVG', () => {
  for (const n of objectNames) wellFormed(object(n, courseBlue, reward), `object ${n}`);
  for (const n of illustrationNames) wellFormed(illustration(n, courseBlue, reward), `illustration ${n}`);
  for (const n of Object.keys(uiIconBodies) as UiIconName[]) wellFormed(uiIcon(n), `ui icon ${n}`);
  for (const s of ['independent', 'assisted', 'revealed', 'level'] as const) wellFormed(stamp(s, courseBlue, reward, soonGrey), `stamp ${s}`);
  for (const v of ['ink', 'blue', 'white'] as const) wellFormed(appIcon(v), `app icon ${v}`);
  wellFormed(appIconMono(), 'one-colour icon');
  wellFormed(mark(iconColors.white), 'logo');
});

test('flat style: no gradients, filters or blur anywhere', () => {
  const all = [...objectNames.map((n) => object(n, courseBlue, reward)), ...illustrationNames.map((n) => illustration(n, courseBlue, reward))].join('');
  assert.ok(!/Gradient|<filter|blur/i.test(all));
});

test('the 3D of the Me tab: well-formed, flat, a column per level in pieces that fit together, the stack capped', () => {
  for (const t of [solidTones, darkSolidTones]) {
    const columns = course.levels.map((l, i) => ({ total: l.lessons.length, done: i === 0 ? l.lessons.length : i === 1 ? 2 : 0, ...t.levels[l.id] }));
    const art = levelColumns(columns, t.slab);
    const frame = /viewBox="[^"]+"/.exec(art.slab)![0];
    wellFormed(art.slab, 'slab');
    art.columns.forEach((c, i) => {
      wellFormed(c.xml, `column ${i}`);
      wellFormed(c.socket, `socket ${i}`);
      assert.ok(c.socket.includes(frame) && c.socket.includes(t.levels[course.levels[i].id].tone.right), 'the socket in the level colour');
      assert.ok(!/Gradient|<filter|blur/i.test(c.xml));
      assert.ok(c.xml.includes(frame), 'every piece in the same frame, so they lie on each other');
      assert.ok(c.left >= 0 && c.left + art.column <= art.width + 0.01 && c.top >= 0 && c.bottom <= art.height, `column ${i} is inside`);
      if (i > 0) assert.ok(Math.abs(c.cx - art.columns[i - 1].cx - art.step) < 1e-9, 'one step apart');
    });
    assert.ok(art.columns[0].xml.includes(t.levels.motion.tone.left) && !art.columns[0].xml.includes(t.levels.motion.pale.left), 'a finished level has no pale part');
    assert.ok(!art.columns[3].xml.includes(t.levels.energy.tone.left), 'an untouched level has no coloured part');
    for (const n of [0, 1, 6, 40]) wellFormed(streakStack(n, t.gold, t.none).xml, `stack ${n}`);
  }
  const tiles = (n: number) => streakStack(n, solidTones.gold, solidTones.none).xml.split(`fill="${solidTones.gold.top}"`).length - 1;
  assert.equal(tiles(6), 6);
  assert.equal(tiles(40), STACK_MAX);
  assert.equal(tiles(0), 0);
});

test('Learn has one touching row of five bobs and one lifted bob in course order', () => {
  for (const dark of [false, true]) {
    const xml = courseCradle(dark);
    wellFormed(xml, 'course cover');
    const bobs = Array.from(xml.matchAll(/<circle cx="([^"]+)" cy="([^"]+)" r="([^"]+)" fill="([^"]+)"/g),
      ([, x, y, r, color]) => ({ x: +x, y: +y, r: +r, color }));
    assert.deepEqual(bobs.map(b => b.color), course.levels.map(l => levelPalette[l.id].face));
    assert.ok(bobs[0].y < bobs[1].y && bobs[0].x + bobs[0].r < bobs[1].x - bobs[1].r);
    for (let i = 2; i < bobs.length; i++) {
      assert.equal(bobs[i].y, bobs[i - 1].y);
      assert.equal(bobs[i].x - bobs[i - 1].x, bobs[i].r + bobs[i - 1].r);
    }
  }
});

test('the map puck: well-formed and flat for every level, state and theme; its arcs are the chapters done', () => {
  const looks = ['gold', 'done', 'next', 'open', 'locked'] as const;
  for (const lv of course.levels)
    for (const dark of [false, true])
      for (const look of looks) {
        const xml = puckArt(look, puckTones(lv.id, dark, look), { done: 1, total: 3 });
        wellFormed(xml, `puck ${lv.id} ${look}`);
        assert.ok(!/Gradient|<filter|blur/i.test(xml), 'flat');
      }
  const tones = { ...puckTones('motion', false, 'open'), lit: '#010203' };
  const lit = (done: number) => puckArt('open', tones, { done, total: 3 }).split('#010203').length - 1;
  assert.deepEqual([lit(0), lit(2), lit(3)], [0, 2, 3]);
  assert.ok(puckArt('gold', puckTones('energy', false, 'gold')).includes(reward.face), 'yellow only where it was earned');
  for (const look of ['done', 'next', 'open', 'locked'] as const) assert.ok(!puckArt(look, puckTones('energy', false, look)).includes(reward.face));
});

test('every lesson has its 3D drawing, well-formed and flat in both themes, with words for a screen reader', () => {
  const ids = course.levels.flatMap((l) => l.lessons.map((r) => r.id));
  assert.deepEqual([...drawnLessons].sort(), [...ids].sort());
  for (const id of ids)
    for (const dark of [false, true]) {
      const art = lessonArt(id, dark)!; // paint throws on a colour the set does not have
      wellFormed(art.xml, `${id} ${dark ? 'dark' : 'light'}`);
      assert.ok(!/var\(|Gradient|<filter|blur/i.test(art.xml), `${id}: flat, all colours in`);
      assert.ok(art.width > 100 && art.height > 50 && art.label.length > 30, `${id}: a size and a description`);
    }
  assert.notEqual(lessonArt('normal-reaction', false)!.xml, lessonArt('normal-reaction', true)!.xml);
  assert.equal(lessonArt('nope', false), undefined);
});

test('the flying ball: the still picture is the drawing without its ball, in the same frame, and the ball lands in it', () => {
  const full = motionDrawings.projectiles();
  const still = projectilesNoBall();
  assert.deepEqual(still.box, full.box);
  assert.ok(full.body.startsWith(still.body) && full.body.slice(still.body.length).startsWith('<circle'), 'only the ball is missing');
  const f = lessonFlight('projectiles', false)!;
  wellFormed(f.still, 'still');
  wellFormed(f.ball, 'ball');
  assert.ok(f.ticks > 0 && f.ticks / f.rate < 0.5, 'a quick toss');
  const [, y0, z0] = flightPoint(0);
  const [x, y, z] = flightPoint(f.ticks);
  assert.equal(y, y0);
  assert.ok(z < z0 && x > FLIGHT.W, 'it has fallen and moved off the block');
  assert.equal(lessonFlight('hooke', false), undefined);
});
