import { test } from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../content/course.ts';
import { freshSources, freshSkills } from '../content/practice/motion/fresh-skills.ts';
import { trails } from '../me/skillTrail.ts';
import { FRESH_COURSE_ID, freshBank, freshItems, freshOffers, freshSkillForLesson } from './fresh-bank.ts';
import { gradeFresh, parseFreshLink, showFreshEvidence } from './fresh-player.ts';

const topics = course.levels.filter(level => level.id !== 'motion');
const all = new Set(topics.flatMap(level => level.lessons.map(row => row.id)));
const courseId = FRESH_COURSE_ID;

test('post-Motion practice is earned per completed lesson, never per section or linked URL', () => {
  assert.equal(all.size, 18);
  assert.equal(freshSkills.length, 23);
  for (const level of topics) for (const { id } of level.lessons) {
    const query = { courseId, registeredFinished: new Set([id]), seenFamilyIds: [] as string[] };
    const skillId = freshSkillForLesson(id);
    assert.ok(skillId, id);
    assert.equal(skillId, id);
    assert.deepEqual(freshSources[skillId], trails[level.id].find(entry => entry.lesson === id)?.keys);
    const offers = freshOffers(query);
    assert.equal(offers.length, 1, id);
    assert.equal(offers[0].skillId, id);
    assert.equal(offers[0].count, 3);
    assert.equal(offers[0].starter, false);
    const path = { courseId, skillId, lessonId: id, count: '3', from: 'me' };
    assert.deepEqual(parseFreshLink(path), { kind: 'start', courseId, skillId, lessonId: id, expectedCount: 3, from: 'me' });
    const other = [...all].find(other => id !== other)!;
    assert.equal(parseFreshLink({ ...path, lessonId: other }), null);
    assert.deepEqual(freshItems({ ...query, lessonId: other }), []);
    assert.deepEqual(freshItems({ ...query, skillId, registeredFinished: new Set([other]) }), []);
    assert.deepEqual(freshItems({ ...query, skillId, registeredFinished: new Set() }), []);
    const items = freshItems({ ...query, skillId, lessonId: id });
    assert.equal(items.length, 3);
    assert.ok(items.some(item => item.visual), 'No evidence to read in ' + id);
    assert.deepEqual(new Set(items.map(item => item.screen.kind)), new Set(['response', 'choice']), id);
    for (const item of items) {
      assert.equal(item.skillId, id);
      assert.equal(item.lessonId, id);
      assert.deepEqual(item.prerequisites, [id]);
      assert.equal(item.canonicalId, level.id + '/' + item.id);
      assert.ok(item.familyId.startsWith(level.id + '/'), item.id);
    }
    for (let seen = 0; seen <= 3; seen++) {
      const seenFamilyIds = items.slice(0, seen).map(item => item.familyId);
      assert.deepEqual(freshItems({ ...query, seenFamilyIds }), items.slice(seen));
      assert.equal(freshOffers({ ...query, seenFamilyIds })[0]?.count ?? 0, 3 - seen);
    }
  }
});

test('each new screen has a worked solution, a distinct distractor cue and a safe grading boundary', () => {
  const postMotion = freshBank.filter(item => all.has(item.lessonId));
  assert.equal(postMotion.length, 54);
  for (const item of postMotion) {
    const { screen, id } = item;
    assert.equal(screen.id, id);
    assert.deepEqual(item.courseIds, [courseId]);
    for (const field of [screen.prompt, screen.why, item.hint, item.feedback, item.mistake]) assert.ok(field.trim(), id);
    if (screen.kind === 'choice') {
      assert.equal(screen.options.length, 3, id);
      assert.equal(new Set(screen.options.map(o => o.label)).size, 3, id);
      const distractors = screen.options.filter(o => !o.correct);
      assert.equal(distractors.length, 2, id);
      assert.equal(new Set(distractors.map(o => o.hint)).size, 2, id);
      for (const option of screen.options) {
        assert.equal(gradeFresh(item, { choice: option.id }), !!option.correct);
        if (!option.correct) assert.ok(option.hint?.trim(), id);
      }
      assert.equal(gradeFresh(item, { choice: 'retired' }), null);
    } else {
      const { unit, value } = screen.answer;
      assert.equal(gradeFresh(item, { value: String(value) }), null);
      assert.equal(gradeFresh(item, { value: value + ' wrong' }), null);
      assert.equal(gradeFresh(item, { value: value + ' ' + unit }), true, id);
      assert.ok(screen.missCues?.length, id);
      for (const miss of screen.missCues) {
        assert.ok(miss.cue.trim());
        assert.equal(gradeFresh(item, { value: miss.value + ' ' + unit }), false, id);
      }
    }
  }
});

test('after Why, editable retries show the original apparatus, not the solution or a second load shift', () => {
  const visualItems = freshBank.filter(item => all.has(item.lessonId) && item.visual);
  assert.equal(visualItems.length, 18);
  const retry = { checked: false, correct: false, solutionSeen: true };
  for (const { id, visual } of visualItems) {
    assert.equal(showFreshEvidence(visual, retry), false, id);
    assert.equal(showFreshEvidence(visual, { ...retry, checked: true }), true, id);
    assert.equal(showFreshEvidence(visual, { checked: true, correct: true, solutionSeen: false }), true, id);
    assert.equal(showFreshEvidence(visual, { checked: true, correct: false, solutionSeen: false }), false, id);
  }
  for (const { visual } of freshBank) {
    if (visual?.kind === 'position' || visual?.kind === 'route') {
      assert.equal(showFreshEvidence(visual, retry), true, 'Keep the earlier Motion worked-trace contract');
    }
  }
});
