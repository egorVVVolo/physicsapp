import test from 'node:test';
import assert from 'node:assert/strict';
import {lessons} from '../content/lessons.ts';
import {startState} from '../session/logic.ts';
import {FIELDWORK_LESSONS,fieldLessonLesson,readFieldworkCourseLink as resolve} from './lesson.ts';
test('only the two ready first-level lessons are eligible, never arbitrary route input',()=>{
 assert.equal(fieldLessonLesson('two-clocks'),'average-speed');assert.equal(fieldLessonLesson('turning-point'),'distance-direction');assert.equal(fieldLessonLesson('density-upthrust'),undefined);
 assert.throws(()=>resolve('two-clocks',lessons['distance-direction'],null,false,[]));
});
test('new vs current vs existing receipt; unrecognized or unreadable saves cannot be overwritten',()=>{
 const l=lessons[FIELDWORK_LESSONS['two-clocks']];const make=(idx:number,finished:boolean,stamp=20)=>JSON.stringify({v:2,lessonId:l.id,revision:l.progressRevision,updatedAt:stamp,state:{...startState,index:idx,finished}});
 const read=(raw:string|null,done=false)=>resolve('two-clocks',l,raw,done,[]);
 assert.equal(read(null).kind,'new');assert.equal(read(null,true).kind,'finished');assert.equal(read(make(1,false)).kind,'resume');assert.equal(read(make(1,false),true).kind,'resume');
 assert.notEqual(read(make(1,false)).receipt,read(make(1,false,25)).receipt);assert.equal(read(make(2,true)).kind,'finished');
 assert.throws(()=>read('{'));assert.throws(()=>read(JSON.stringify({v:2,lessonId:l.id,revision:-999,state:{index:1}})));
});
