import type { PracticeTab } from './practice-tab';
const KEY = 'practice-tab/v1';
let active: { owner: object; raw: string | null } | undefined;

function sameReload(mode: string) {
  const entry = window.performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const clean = (path: string) => path.replace(/\.html$/,'').replace(/\/$/,'');
  const target = '/practice/' + mode;
  return entry?.type === 'reload' && clean(new URL(entry.name).pathname) === target && clean(window.location.pathname) === target;
}

/** One owner per mounted practice route. A normal entry starts fresh, even if its opener copied sessionStorage.
 * Only the first matching hard reload of a document can hydrate a prior set; StrictMode repeats share an owner. */
export const practiceTab: PracticeTab = {
  open(owner, mode) {
    if (active?.owner === owner) return active.raw;
    let raw: string | null = null;
    try {
      if (!active && sameReload(mode)) raw = window.sessionStorage.getItem(KEY);
      else window.sessionStorage.removeItem(KEY);
    } catch { /* Optional, e.g. privacy settings block storage. */ }
    active = { owner, raw };
    return raw;
  },
  write(owner, raw) {
    if (active?.owner !== owner) return;
    try {
      if (raw === null) window.sessionStorage.removeItem(KEY);
      else window.sessionStorage.setItem(KEY, raw);
      active.raw = raw;
    } catch { /* The in-memory set still works. */ }
  },
};
