import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { itemsOf, parseProgress, recordPick, runOf, startState } from '../session/logic.ts';
import { inspectMark, meeting, railReading } from './position-meeting.ts';
import { meetingPositions, meetingTimes, readMeetingDraft, updateMeetingDraft, writeMeetingDraft, type MeetingDraft } from './position-meeting-draft.ts';

const place = (draft: MeetingDraft, time: number, position: number) =>
  updateMeetingDraft(draft, { type: 'choose', point: { time, position } });
const check = (draft: MeetingDraft) => updateMeetingDraft(draft, { type: 'check' });
const reload = (draft: MeetingDraft) => readMeetingDraft(writeMeetingDraft(draft));
const fresh = () => readMeetingDraft();
const fixed = () => check(place(check(place(fresh(), 6, 6)), 6, 0));

test('resumes an unchecked or checked endpoint without repairing or replacing the student’s choice', () => {
  const clean = fresh();
  assert.deepEqual(meetingTimes, [0,2,4,6]);
  assert.deepEqual(meetingPositions, [-6,-4,-2,0,2,4,6]);
  assert.equal(check(clean), clean, 'opening is not answering');
  assert.equal(place(clean, 4, 6), clean, 'endpoint belongs to exactly 6 s');
  assert.equal(place(clean, 6, 5), clean, 'unsupported coordinate must not leave the authored grid');
  const attempted = reload(place(clean, 6, 2));
  assert.deepEqual(attempted, { step:'A', endpoints:{ A:2 } });
  const missed = reload(check(attempted));
  assert.deepEqual(missed, { step:'A', endpoints:{ A:2 }, endpointChecked:true });
  const moved = reload(place(missed, 6, 6));
  assert.deepEqual(moved, { step:'A', endpoints:{ A:6 } });
  const withA = reload(check(moved));
  assert.deepEqual(withA, { step:'B', endpoints:{ A:6 } });
  const checkedB = reload(check(place(withA, 6, -2)));
  assert.deepEqual(checkedB, { step:'B', endpoints:{ A:6, B:-2 }, endpointChecked:true });
  assert.deepEqual(reload(check(place(checkedB, 6, 0))), { step:'meeting', endpoints:{ A:6, B:0 } });
  assert.deepEqual(clean, { step:'A', endpoints:{} }, 'moves do not mutate old snapshots');
});

test('wrong time and right time/wrong height each reopen the exact inspected coordinate', () => {
  for (const [time, position, diagnosis] of [[2,-2,'A'], [4,0,'height'], [2,0,'neither']] as const) {
    const picked = reload(place(fixed(), time, position));
    assert.deepEqual(picked.point, { time, position });
    assert.equal(picked.inspecting, undefined, 'an untouched choice is not checked behind the learner’s back');
    const inspected = reload(check(picked));
    assert.equal(inspected.inspecting, true);
    assert.deepEqual(inspected.point, { time, position });
    assert.equal(inspectMark(inspected.point!), diagnosis);
    assert.equal(place(inspected, 4, 2), inspected, 'move is deliberate; no hidden mark change during inspection');
    const again = reload(updateMeetingDraft(inspected, { type:'move' }));
    assert.equal(again.inspecting, undefined);
    assert.deepEqual(again.point, {time, position}, 'the learner edits their own mark');
    const solved = reload(check(place(again, 4, 2)));
    assert.deepEqual(solved, { step:'result', endpoints:{A:6,B:0}, point:meeting });
    assert.deepEqual(railReading(meeting.time), { A:2, B:2 });
  }
});

test('after-crossing prediction stays ungraded and survives separately from its explicit Check', () => {
  for (const choice of ['A','level','B'] as const) {
    const result = reload(check(place(fixed(), 4, 2)));
    assert.equal(updateMeetingDraft(result, {type:'check-prediction'}), result);
    const prediction = reload(updateMeetingDraft(result, {type:'predict',choice}));
    assert.equal(prediction.prediction, choice);
    assert.equal(prediction.predictionChecked, undefined);
    const checked = reload(updateMeetingDraft(prediction, {type:'check-prediction'}));
    assert.equal(checked.predictionChecked, true);
    assert.equal(checked.prediction, choice);
    assert.deepEqual(checked.point, {time:4,position:2});
    assert.equal(updateMeetingDraft(checked, {type:'predict',choice:'A'}), checked);
  }
  assert.deepEqual(railReading(5), { A:4, B:1 });
});

test('rejects malformed or contradictory blobs without manufacturing a correct outcome', () => {
  const start = { v:1, step:'A', endpoints:{} };
  const draft = { v:1, step:'meeting', endpoints:{ A:6, B:0 } };
  const bad: unknown[] = [
    null, [], {}, { ...start,v:2 }, { ...start,step:'unknown' }, { ...start,endpoints:{B:0} },
    { ...start,endpoints:{A:7} }, { ...start,endpointChecked:true }, { ...start,endpointChecked:false },
    { ...start,endpoints:{A:6},endpointChecked:true }, { ...start,outcome:'independent' }, { ...start,marks:1 },
    { ...draft,endpoints:{A:4,B:0} }, { ...draft,endpoints:{A:6} },
    { ...draft,point:{ time:3,position:2 } }, { ...draft,point:{ time:4,position:99 } },
    { ...draft,point:{ time:4,position:2,correct:true } },
    { ...draft,point:{ time:4,position:2 },inspecting:true },
    { ...draft,step:'result',point:{ time:4,position:0 } },
    { ...draft,step:'result' },
    { ...draft,prediction:'A' },
    { ...draft,step:'result',point:meeting,predictionChecked:true },
    { ...draft,step:'result',point:meeting,prediction:'both' },
  ];
  for (const value of bad) assert.deepEqual(readMeetingDraft(JSON.stringify(value)), fresh(), JSON.stringify(value));
  for (const raw of [undefined, '', '2:2', '{broken', ' '.repeat(513)]) assert.deepEqual(readMeetingDraft(raw), fresh());
});

test('the real v2 progress reader preserves old picks, marks, and runs; only this optional pick is new', () => {
  const lesson = lessons['position-graph'];
  assert.equal(lesson.challenge?.id, 'challenge');
  const index = itemsOf(lesson).length - 1;
  const state = {
    ...startState, index, activeMs:31_766,
    outcomes:{ 'stop-at-seven':'independent' as const, 'sled-tangent':'assisted' as const, 'turn-or-cross':'revealed' as const },
    marks:{ 'sled-tangent':[1,2] as [number,number] },
    wrong:{ 'turn-or-cross':['wrong-picked'] },
  };
  const old = { v:2, lessonId:lesson.id, revision:lesson.progressRevision, state, updatedAt:1770000000000 };
  const decoded = parseProgress(JSON.stringify(old), lesson);
  assert.ok(decoded);
  assert.deepEqual(readMeetingDraft(decoded.state.picks.challenge), fresh());
  const malformed = recordPick(decoded.state, 'challenge', '{"v":1,"step":"result"}');
  const oldMalformed = parseProgress(JSON.stringify({ ...old,state:malformed }),lesson);
  assert.ok(oldMalformed);
  assert.deepEqual(oldMalformed.state, malformed, 'reader still accepts unaffected lesson sections');
  assert.deepEqual(readMeetingDraft(oldMalformed.state.picks.challenge),fresh());
  const inspected = check(place(fixed(),4,-2));
  const next = recordPick(decoded.state,'challenge',writeMeetingDraft(inspected));
  const restored = parseProgress(JSON.stringify({ ...old,state:next }),lesson);
  assert.ok(restored);
  assert.deepEqual(readMeetingDraft(restored.state.picks.challenge),inspected);
  const {picks, ...earlier}=restored.state;
  assert.deepEqual(earlier,{index:decoded.state.index, finished:decoded.state.finished, outcomes:decoded.state.outcomes,
    marks:decoded.state.marks, wrong:decoded.state.wrong, activeMs:decoded.state.activeMs,lastAt:decoded.state.lastAt});
  assert.deepEqual(picks,{challenge:writeMeetingDraft(inspected)});
  assert.deepEqual(runOf(lesson,restored.state,old.updatedAt),runOf(lesson,decoded.state,old.updatedAt));
});
