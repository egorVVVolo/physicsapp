// Home is first a way back into work. Reserve the optional invitation for a
// positively empty desk, including the hero lesson excluded from ResumeShelf.
export function allowDailyOffer(s: {
  ready: boolean; readsOk: boolean; lessonsStarted: number; freshActive: boolean; mixedStarted: boolean;
}) {
  return s.ready && s.readsOk && s.lessonsStarted === 0 && !s.freshActive && !s.mixedStarted;
}
