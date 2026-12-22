import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { DailyLabPick } from '@/daily/catalog';
import { dailyLabFor } from '@/daily/schedule';
import { dailyReceipts } from '@/session/storage';
import { feedback } from '@/ui/feedback';

type Selection = ReturnType<typeof dailyLabFor>;
type Result = { pick: DailyLabPick; saved: boolean; fresh: boolean };

type State = { selection?: Selection; picked?: DailyLabPick; result?: Result; saving: boolean; choose: (index: DailyLabPick) => void; submit: () => void };
const Session = createContext<State | null>(null);
export function useDailyLab() {
  const state = useContext(Session);
  if (!state) throw new Error('Missing daily lab session');
  return state;
}

// Keep the checked result in memory while the learner explores, even when storage is unavailable.
export function DailyLabSession({ children }: { children: ReactNode }) {
  const [selection, select] = useState<Selection>();
  const [picked, pick] = useState<DailyLabPick>();
  const [result, receive] = useState<Result>();
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const pinned = useRef<Selection | null>(null);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    // The exported web shell does not know the learner’s date. Resolve and pin
    // it once on entry, not again when midnight arrives while they are playing.
    const today = pinned.current ?? dailyLabFor(new Date());
    pinned.current = today;
    let live = true;
    dailyReceipts.load({ dayKey: today.dayKey, id: today.lab.id }).then(saved => {
      if (!live) return;
      if (saved !== undefined) receive({ pick: saved, saved: true, fresh: false });
      select(today);
    });
    return () => { live = false; mounted.current = false; };
  }, []);

  const choose = (index: DailyLabPick) => {
    if (busy.current || result) return;
    if (index !== picked) feedback.pick();
    pick(index);
  };
  const submit = async () => {
    if (picked === undefined || !selection || result || busy.current) return;
    busy.current = true;
    setSaving(true);
    const committed = await dailyReceipts.save({ dayKey: selection.dayKey, id: selection.lab.id }, picked);
    if (!mounted.current) return;
    if (committed.fresh) {
      if (committed.pick === selection.lab.correct) feedback.right();
      else feedback.wrong();
    }
    receive(committed);
    setSaving(false);
  };

  return <Session.Provider value={{ selection, picked, result, saving, choose, submit }}>{children}</Session.Provider>;
}
