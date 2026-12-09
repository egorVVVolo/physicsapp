import type { Outcome } from '../session/logic.ts';

export const LIFT_TRANSFER_KEY = 'progress/pilot/braking-lift/v1';
export const HOUR = 60 * 60 * 1000;
const WAIT = 48 * HOUR;
export type LiftDirection = 'up' | 'down';
export type LiftGrade = { direction: boolean; velocity: 'correct' | 'sign' | 'magnitude' };
type Receipt = LiftGrade & { at: number };
export type LiftRecord = {
  anchor: { at: number; outcome: Outcome };
  consulted: boolean;
  openedAt?: number;
  first?: Receipt;
  solutionSeen?: true;
};

export function gradeLift(direction: LiftDirection | null, raw: string): LiftGrade | null {
  const clean = raw.trim().replace(/^−/, '-').replace(',', '.');
  if (!direction || !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean)) return null;
  const v = Number(clean);
  if (!Number.isFinite(v)) return null;
  return { direction: direction === 'up', velocity: v === -3 ? 'correct' : v === 3 ? 'sign' : 'magnitude' };
}
export function liftStatus(r: LiftRecord | null, now: number): 'absent' | 'waiting' | 'due' | 'checked' {
  return !r ? 'absent' : r.first ? 'checked' : now - r.anchor.at >= WAIT ? 'due' : 'waiting';
}
export const isLateLiftCheck = (record: LiftRecord) => Boolean(record.first && record.first.at - record.anchor.at > 72 * HOUR);

type IO = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> };
export type TransferLock = <T>(task: () => Promise<T>) => Promise<T>;
export function createLiftTransferStore(io: IO, lock: TransferLock = task => task()) {
  let tail: Promise<unknown> = Promise.resolve();
  const read = async (): Promise<LiftRecord | null> => {
    const raw = await io.getItem(LIFT_TRANSFER_KEY);
    if (raw === null) return null;
    const r = JSON.parse(raw) as LiftRecord | null;
    if (!r?.anchor || !Number.isFinite(r.anchor.at) || !['independent','assisted','revealed'].includes(r.anchor.outcome) ||
        typeof r.consulted !== 'boolean' || (r.first !== undefined &&
        (!r.first || typeof r.first.direction !== 'boolean' || !['correct','sign','magnitude'].includes(r.first.velocity) ||
         !Number.isFinite(r.first.at) || r.first.at < r.anchor.at + WAIT))) throw Error('Invalid lift transfer record');
    return r;
  };
  const write = (change: (r: LiftRecord | null) => LiftRecord | null) => {
    const step = tail.then(() => lock(async () => {
      const current = await read(), next = change(current);
      if (next && next !== current) await io.setItem(LIFT_TRANSFER_KEY, JSON.stringify(next));
      return next;
    }));
    tail = step.catch(() => undefined);
    return step;
  };
  return {
    load: () => tail.then(read),
    anchor: (outcome: Outcome, at = Date.now()) => write(r => r ?? { anchor:{at,outcome}, consulted:false }),
    consult: () => write(r => r && !r.consulted ? {...r,consulted:true} : r),
    open: (at = Date.now()) => write(r => r && liftStatus(r,at) === 'due' && r.openedAt === undefined ? {...r,openedAt:at} : r)
      .then(r => r && ['due','checked'].includes(liftStatus(r,at)) ? r : null),
    check: (grade: LiftGrade, at = Date.now()) => write(r => r && liftStatus(r,at) === 'due'
      ? {...r,openedAt:r.openedAt ?? at,first:{...grade,at}} : r),
    reveal: () => write(r => r?.first && !r.solutionSeen ? {...r,solutionSeen:true} : r),
  };
}
