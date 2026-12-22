import type { Lesson } from '../content/types.ts';
import { readProgressPacket } from '../session/read-progress.ts';
import type { Run } from '../session/logic.ts';
import type { FieldworkId } from './state.ts';

// The two authored cases refer only to these ready lessons in Motion (the first,
// always-open level). No arbitrary query string or catalog substitution can unlock another course.
export const FIELDWORK_LESSONS = {'two-clocks':'average-speed','turning-point':'distance-direction'} as const;
export type FieldLessonKind='new'|'resume'|'finished'|'unavailable';
export function fieldLessonLesson(id:unknown){return id==='two-clocks'||id==='turning-point'?FIELDWORK_LESSONS[id]:undefined;}
export function readFieldworkCourseLink(id:FieldworkId,lesson:Lesson,raw:string|null,registered:boolean,runs:readonly Run[]) {
  if(FIELDWORK_LESSONS[id]!==lesson.id) throw Error('Unrelated course lesson');
  const saved=readProgressPacket(raw,lesson,true);
  // A retired save is NOT an empty desk. Only normal Learn can decide on its migration.
  if(raw!==null && !saved) throw Error('Unavailable lesson version');
  const established=!!saved?.state.finished || registered || runs.length>0;
  const kind:FieldLessonKind=saved && !saved.state.finished && saved.state.index>0 ? 'resume' : established ? 'finished' : 'new';
  return {kind,saved,run:runs.at(-1),lesson,receipt:JSON.stringify([kind,saved?.revision??null,saved?.state.index??null,saved?.updatedAt??null,runs.at(-1)?.at??null])};
}
