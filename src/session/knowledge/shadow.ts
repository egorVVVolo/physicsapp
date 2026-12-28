// Stage 1. Pure, reversible interpretation. The caller supplies one profile's storage namespace.
import { lessons } from '../../content/lessons.ts';
import { freshItem, freshItems, FRESH_COURSE_ID } from '../../practice/fresh-bank.ts';
import { gradeFresh } from '../../practice/fresh-player.ts';
import { FRESH_KEY, readFreshSnapshot } from '../../practice/fresh-state.ts';
import { dueDay, parseMemory } from '../../practice/memory.ts';
import type { Run } from '../logic.ts';
import { runSkillCheckIds } from '../run-skill-check.ts';
import { readyRefs } from '../progress.ts';
import { dayKey } from '../streak.ts';
import { aliases, bindings, catalogueVersion, skillsById } from './catalogue.ts';
import { foldHistory, type Observation } from './model.ts';
import { cues } from './read.ts';
import { reboundKey, replay } from './rebound.ts';

export const startingKey = 'progress/starting-point/wph11/v1';
const lessonIds = readyRefs.map(({r}) => r.id);
const keys = ['finished/v1','memory/v1',FRESH_KEY,reboundKey,...lessonIds.map(id => 'runs/v1/' + id)];
type Packet = ReadonlyMap<string, string | null>;
type Device = { getItem(key: string): Promise<string | null> };
// Use the original parser in the isolated I52 checkout. No questionnaire content travels to main.
type StartingParser = (raw: string | null, now: number) => {
  wph11?: { applied: { mode: 'suggest' | 'full'; appliedAt: number } | null };
  probes?: readonly { skill: string; at: number; source: string; result: string }[];
};
type Context = { profile: string; now: number; starting?: StartingParser };
export type Fact = Omit<Observation,'skill'> & {
  skill: string; source: 'run' | 'fresh' | 'rebound'; part: string; sourceAttemptId: string;
  revision: number | null | 'legacy'; helpBeforeFirst: boolean | 'unknown';
  timeQuality: 'completion' | 'answer'; revealed: boolean | 'unknown'; scoringVersion: 1;
};

function valid(value: unknown): asserts value {
  if (!value) throw Error('Inconsistent learning history');
}
function date(at: number, now: number) {
  valid(Number.isSafeInteger(at) && at >= 0 && at <= now && Number.isFinite(new Date(at).getTime()));
}
function object(v: unknown) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

export function normalise(packet: Packet, { profile, now }: Context) {
  valid(profile.trim());
  date(now, now);
  const get = (key: string) => {
    const raw = packet.get(key);
    valid(raw === null || typeof raw === 'string');
    return raw;
  };
  const finished = JSON.parse(get('finished/v1') ?? '[]');
  valid(Array.isArray(finished) && finished.every(x => typeof x === 'string'));
  const memoryRaw = get('memory/v1');
  const memory = parseMemory(memoryRaw, {});
  const today = dayKey(new Date(now));
  if (memoryRaw !== null) {
    const raw = JSON.parse(memoryRaw);
    valid(raw?.v === 1 && object(raw.cards) && Object.keys(raw.cards).length === Object.keys(memory.cards).length);
  }
  const facts: Fact[] = [];
  const gaps = new Set<string>();
  const uncertain = new Set<string>();
  const missing = new Set<string>();
  const due = new Map<string, { key:string; day:string; last:string }>();
  const add = (data: Omit<Fact,'id'|'scoringVersion'>) => facts.push({
    ...data, id:JSON.stringify([profile,data.source,data.sourceAttemptId,data.part]), scoringVersion:1,
  });
  for (const [key,card] of Object.entries(memory.cards)) {
    valid(card.seen <= today);
    const anchor = bindings.get(key);
    if (!anchor || anchor.source !== 'run') continue;
    const day = dueDay(card);
    const previous = due.get(anchor.skill);
    if (!previous || previous.day > day || (previous.day === day && previous.key > key))
      due.set(anchor.skill,{key, day, last:card.last});
    if (card.last !== 'independent') uncertain.add(anchor.skill);
  }
  for (const lesson of lessonIds) {
    const runs: (Run & { revision?: number })[] = JSON.parse(get('runs/v1/' + lesson) ?? '[]');
    valid(Array.isArray(runs) && (!runs.length || finished.includes(lesson)));
    const stamps = new Map<number,string>();
    for (const run of runs) {
      date(run.at,now);
      valid(object(run.outcomes) && object(run.wrong) && object(run.marks ?? {}) && Number.isFinite(run.ms) && run.ms >= 0);
      if (run.revision !== undefined && run.revision !== lessons[lesson].progressRevision) {
        gaps.add(lesson + '/revision');
        for (const b of bindings.values()) if (b.source === 'run' && b.lesson === lesson) missing.add(b.family);
        continue;
      }
      const signature = JSON.stringify([run.outcomes,run.wrong,run.marks ?? {}].map(record =>
        Object.entries(record).sort(([a],[b]) => a.localeCompare(b))));
      valid(!stamps.has(run.at) || stamps.get(run.at) === signature);
      stamps.set(run.at,signature);
      for (const part of runSkillCheckIds(lessons[lesson],run)) {
        const key = lesson + '/' + part;
        const b = bindings.get(key);
        if (!b) continue;
        const outcome = run.outcomes[part];
        const score = run.marks?.[part];
        if (!outcome || (part.includes('.') && !score)) {
          gaps.add(key);
          missing.add(b.family);
          uncertain.add(b.skill);
          continue;
        }
        const wrong = run.wrong[part] ?? [];
        valid(['independent','assisted','revealed'].includes(outcome) && Array.isArray(wrong)
          && wrong.every(x => typeof x === 'string') && !(wrong.length && outcome === 'independent'));
        if (score !== undefined) valid(Array.isArray(score) && score.length === 2 && score[1] === b.marks
          && Number.isInteger(score[0]) && score[0] >= 0 && score[0] <= b.marks
          && (score[0] === b.marks) === (outcome === 'independent'));
        const limited = runs.length >= 5 || (memory.cards[key]?.n ?? 0) > runs.length;
        if (limited) uncertain.add(b.skill);
        const solo = outcome === 'independent';
        add({ source:'run',sourceAttemptId:lesson + '/' + run.at,part:key,skill:b.skill,family:b.family,
          at:run.at,earliestAt:null,revision:run.revision ?? 'legacy',format:b.format,historyLimited:limited,
          timeQuality:'completion',helpBeforeFirst:solo ? false : 'unknown',
          first:solo ? 'right' : wrong.length ? 'wrong' : 'unknown',
          result:solo ? 'solo' : score && score[0] > 0 ? 'partial' : outcome,
          revealed:outcome === 'revealed' ? true : solo ? false : 'unknown',
          cue:wrong.length === 1 ? cues.get(part + '/' + wrong[0]) : undefined });
      }
    }
  }
  // Missing first outcomes cannot make a later replay look like first exposure.
  for (const [i,fact] of facts.entries()) {
    if (missing.has(fact.family)) facts[i] = { ...fact, historyLimited:true };
  }
  const fresh = readFreshSnapshot(get(FRESH_KEY));
  for (const session of fresh.history) {
    if (session.courseId !== FRESH_COURSE_ID || session.starter) continue;
    date(session.finishedAt,now);
    date(session.startedAt,session.finishedAt);
    for (const [i,a] of session.attempts.entries()) {
      const key = 'fresh/' + a.itemId;
      const b = bindings.get(key);
      const item = freshItem(a.itemId);
      if (!item || !b) { gaps.add(key); continue; }
      valid(!item.starter && session.familyIds[i] === b.family && session.skillId === item.skillId
        && item.courseIds.includes(session.courseId) && (!session.lessonId || session.lessonId === b.lesson)
        && finished.includes(b.lesson) && item.prerequisites.every(id => finished.includes(id))
        && a.checked && a.outcome && a.firstAnswer && a.submitted && a.firstTryCorrect !== null
        && gradeFresh(item,a.firstAnswer) === a.firstTryCorrect && gradeFresh(item,a.submitted) === a.correct);
      add({source:'fresh',sourceAttemptId:session.sessionId,part:key,at:session.finishedAt,earliestAt:session.startedAt,skill:b.skill,
        family:b.family,format:b.format,revision:1,timeQuality:'completion',revealed:a.solutionBeforeCorrect,
        helpBeforeFirst:a.usedHint ? 'unknown' : false,
        result:a.outcome === 'independent' ? 'solo' : a.outcome === 'incorrect' ? 'miss' : a.outcome,
        first:a.firstTryCorrect ? a.usedHint ? 'unknown' : 'right' : 'wrong'});
    }
  }
  const raw = get(reboundKey);
  if (raw !== null) {
    valid(finished.includes('momentum'));
    const log = JSON.parse(raw);
    const runs: Run[] = JSON.parse(get('runs/v1/momentum') ?? '[]');
    valid(runs.some(r => r.at === log.source && r.marks?.['rebound.a']?.[0] < 2)
      || (runs.length >= 5 && runs.every(r => r.at > log.source)));
    for (const row of replay(log,now).rows) {
      add({...row, skill:'momentum.change',source:'rebound',sourceAttemptId:String(log.source),part:row.id,
        revision:1, timeQuality:'answer',helpBeforeFirst:row.first === 'unknown',revealed:row.result === 'miss',
        family:row.task === 2 ? bindings.get('fresh/mv-rewind')!.family : 'bounce'});
    }
  }
  return { facts, gaps, uncertain, due, today, fresh, finished:new Set<string>(finished) };
}

export function evidence(rows: readonly Fact[], now: number) {
  const unique = new Map<string,Fact>();
  for (const row of rows) {
    date(row.at,now);
    if (row.earliestAt != null) date(row.earliestAt,row.at);
    valid(row.id && row.family && skillsById.has(row.skill) && row.scoringVersion === 1
      && ['run','fresh','rebound'].includes(row.source) && ['recognise','guided','apply'].includes(row.format)
      && ['solo','miss','corrected','assisted','revealed','partial'].includes(row.result)
      && (row.result !== 'solo' || (row.first === 'right' && row.helpBeforeFirst === false && !row.revealed)));
    const old = unique.get(row.id);
    valid(!old || Object.keys({...old,...row}).every(k => old[k as keyof Fact] === row[k as keyof Fact]));
    unique.set(row.id,row);
  }
  const groups = new Map<string,Fact[]>();
  for (const row of [...unique.values()].sort((a,b) => a.at-b.at || a.id.localeCompare(b.id))) {
    const list = groups.get(row.skill) ?? [];
    list.push(row);
    groups.set(row.skill,list);
  }
  return groups;
}

export function projectCourse(packet: Packet, ctx: Context) {
  const data = normalise(packet,ctx);
  const groups = evidence(data.facts,ctx.now);
  let diagnostic: 'none'|'suggest'|'full'|'unavailable' = 'none';
  const support = new Set<string>();
  if (ctx.starting) {
    try {
      valid(packet.has(startingKey));
      const book = ctx.starting(packet.get(startingKey) ?? null,ctx.now);
      const applied = book.wph11?.applied;
      if (applied) {
        date(applied.appliedAt,ctx.now);
        valid(applied.mode === 'full' || applied.mode === 'suggest');
        diagnostic = applied.mode;
        if (diagnostic === 'suggest') for (const probe of book.probes ?? []) {
          const id = aliases.get(probe.skill);
          if (id && probe.source === 'probe' && probe.result === 'miss'
            && Number.isSafeInteger(probe.at) && probe.at >= 0 && probe.at <= applied.appliedAt
            && ctx.now - probe.at <= 14 * 86400000) support.add(id);
        }
      }
    } catch { support.clear(); diagnostic = 'unavailable'; }
  }
  const available = new Map<string,string>();
  if (!data.fresh.active) {
    for (const lessonId of data.finished) {
      if (!lessonIds.includes(lessonId)) continue;
      for (const item of freshItems({ courseId:FRESH_COURSE_ID, lessonId, registeredFinished:data.finished,
        seenFamilyIds:data.fresh.seenFamilyIds })) {
        const skill = bindings.get('fresh/' + item.id)?.skill;
        if (skill && !available.has(skill)) available.set(skill,item.id);
      }
    }
  }
  const views = Array.from(skillsById, ([skill,desc]) => {
    const rows = groups.get(skill) ?? [];
    const deadline = data.due.get(skill);
    const seenFamilies = new Set<string>();
    const timeline = rows.map(row => {
      const seenBefore = seenFamilies.has(row.family) ? true : row.historyLimited ? 'unknown' as const : false;
      seenFamilies.add(row.family);
      return { ...row, seenBefore };
    });
    const view = foldHistory(timeline, !!deadline && deadline.day <= data.today, true, '');
    const latest = rows.at(-1);
    const conflict = rows.findLast(r => r.result !== 'solo');
    const candidate = available.get(skill);
    const next = candidate && !rows.some(row => row.family === freshItem(candidate)?.familyId) ? candidate : undefined;
    const blocked = data.uncertain.has(skill) || diagnostic === 'full'
      || diagnostic === 'unavailable' || data.gaps.size > 0;
    const action = view.action === 'offer-shorter' && blocked ? 'transfer' : view.action;
    const reasonId = action === 'clarify' ? conflict?.result ?? 'miss' : view.reviewDue ? 'due'
      : latest?.historyLimited ? 'limited' : view.level;
    const basis = action === 'clarify' ? conflict : latest;
    const question = bindings.get(reasonId === 'due' && deadline ? deadline.key : basis?.part ?? '');
    const nextPrompt = next ? freshItem(next)?.screen.prompt : undefined;
    return { ...view, action, skill, deadline, reasonId, asOf:ctx.now, policyVersion:1,
      offerExplanation:!rows.length && support.has(skill),
      evidenceRefs:rows.map(r => r.id), task:question?.prompt ?? basis?.part,
      explanation:explain(reasonId,desc.action,view.cue), next, nextPrompt, estimatedMinutes:next ? 2 : undefined, expiresOn:deadline?.day,
      fallback:next ? undefined : data.fresh.active ? 'resume-practice' : 'continue-course' };
  });
  return { status:data.gaps.size || diagnostic === 'unavailable' ? 'partial' as const : 'ready' as const,
    profile:ctx.profile, catalogueVersion, diagnostic, gaps:[...data.gaps].sort(), views };
}

function explain(reason:string, action:string, cue:string) {
  switch (reason) {
    case 'due': return 'This question is due for review. Your earlier result still counts.';
    case 'limited': return 'The saved attempts do not show whether this question was new.';
    case 'assisted': case 'corrected': return 'You corrected this step. Try another example without help.';
    case 'partial': case 'miss': case 'revealed': return cue || 'Which step would you like to check?';
    case 'retained': return 'You applied this again in a new problem at least a week later.';
    case 'consistent': return 'You answered different kinds of questions on your own.';
    case 'independent': return 'You solved one new problem on your own. Try another setting.';
    case 'recognised': return 'You chose the right answer. Try working it out from the measurements.';
    default: return action + '. Try one example.';
  }
}

// One reader per consumer. Invalidating invalidates outstanding work, never the device.
export function createShadowReader() {
  let generation = 0;
  return {
    cancel() { generation++; },
    async read(device:Device, ctx:Context, enabled:boolean) {
      const ticket = ++generation;
      if (!enabled) return {status:'off' as const};
      try {
        const requested = ctx.starting ? [...keys,startingKey] : keys;
        const denied = Symbol('optional read denied');
        const snapshot = () => Promise.all(requested.map(async key => {
          if (key !== startingKey) return device.getItem(key);
          try { return await device.getItem(key); } catch { return denied; }
        }));
        const values = await snapshot();
        if (ticket !== generation) return {status:'stale' as const};
        const again = await snapshot();
        if (ticket !== generation) return {status:'stale' as const};
        valid(values.every((v,i) => v === again[i]));
        const packet = new Map<string,string|null>();
        for (const [i,key] of requested.entries()) {
          const value = values[i];
          if (typeof value !== 'symbol') packet.set(key,value);
        }
        return projectCourse(packet,ctx);
      } catch {
        return ticket === generation ? {status:'unavailable' as const} : {status:'stale' as const};
      }
    },
  };
}
