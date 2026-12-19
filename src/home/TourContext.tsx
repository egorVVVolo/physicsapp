// The tour is a single, opt-in trip through the real tabs. Only the invitation
// is remembered; a reload or direct link never restores or redirects a step.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Platform } from 'react-native';
import { router, usePathname } from 'expo-router';
import { lessonStartHref } from '@/content/lesson-routes';
import { studyChanged } from './tour-entry';
import { readyRefs } from '@/session/progress';
import { APP_TOUR_KEY } from '@/session/first-flight';
import { appTour } from '@/session/storage';

export type TourStep = 'learn' | 'practice' | 'me';
const routes = { home: '/', learn: '/learn', practice: '/revise', me: '/me' } as const;
const following = { learn: 'practice', practice: 'me', me: 'home' } as const;
type Destination = keyof typeof routes;
type Tour = {
  step: TourStep | null;
  offer: boolean | undefined;
  firstVisit: boolean;
  begin: (firstVisit: boolean) => void;
  startLesson: () => void;
  next: (expected: TourStep) => void;
  skip: () => void;
};
const TourContext = createContext<Tour>({ step: null, offer: false, firstVisit: false, startLesson() {}, begin() {}, next() {}, skip() {} });

export function useTour() { return useContext(TourContext); }

export function TourProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [offer, setOffer] = useState<boolean>();
  const [step, setStep] = useState<TourStep | null>(null);
  const [firstVisit, setFirstVisit] = useState(false);
  const starting = useRef(false);
  const intent = useRef<{ from: string; to: string; destination: Destination } | undefined>(undefined);
  useEffect(() => {
    let live = true;
    let dismissedElsewhere = false;
    appTour.open().then(unseen => { if (live && !dismissedElsewhere) setOffer(unseen); });
    const onStore = (event: StorageEvent) => {
      if (studyChanged(event.key)) setFirstVisit(false);
      if (event.key === APP_TOUR_KEY && event.newValue === 'done') {
        dismissedElsewhere = true;
        setOffer(false);
      }
    };
    if (Platform.OS === 'web') window.addEventListener('storage', onStore);
    return () => {
      live = false;
      if (Platform.OS === 'web') window.removeEventListener('storage', onStore);
    };
  }, []);

  useEffect(() => {
    if (!step) return;
    if (intent.current) {
      // Keeping the previous pathname during a cold load is not an exit.
      const { from, to, destination } = intent.current;
      if (pathname === from && pathname !== to) return;
      intent.current = undefined;
      setStep(pathname === to && destination !== 'home' ? destination : null);
    } else if (pathname !== routes[step]) {
      // Browser Back and an ordinary tab/link leave the tour, not trap the
      // learner on a pushed route or commandeer the new destination.
      setStep(null);
    }
  }, [pathname, step]);

  const go = useCallback((destination: Destination) => {
    if (intent.current) return;
    const to = routes[destination];
    if (to === pathname) {
      if (destination === 'home') setStep(null);
      return;
    }
    intent.current = { from: pathname, to, destination };
    // Preserve the practice sample while the stack switches to Home. Mounting
    // normal Practice for a frame could reconcile an unrelated queued credit.
    if (destination !== 'home') setStep(destination);
    router.navigate(to);
  }, [pathname]);

  const begin = useCallback((firstVisit: boolean) => {
    if (pathname !== routes.home || step || intent.current) return;
    starting.current = false;
    setFirstVisit(firstVisit);
    setOffer(false);
    appTour.dismiss();
    go('learn');
  }, [go, pathname, step]);
  const startLesson = useCallback(() => {
    if (!firstVisit || step !== 'me' || pathname !== routes.me || intent.current || starting.current) return;
    starting.current = true;
    setStep(null);
    router.push(lessonStartHref(readyRefs[0].r.id, 'me'));
  }, [firstVisit, pathname, step]);
  const next = useCallback((expected: TourStep) => {
    if (step === expected && pathname === routes[expected]) go(following[expected]);
  }, [go, pathname, step]);
  const skip = useCallback(() => {
    if (step) go('home');
    else {
      setOffer(false);
      appTour.dismiss();
    }
  }, [go, step]);

  useEffect(() => {
    if (!step || pathname !== routes[step]) return;
    if (Platform.OS === 'web') {
      // Screen-specific Escape handlers get the first say; an already
      // handled event (e.g. Close course map) is not also an Exit.
      const onKey = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented || event.repeat || event.isComposing
          || document.querySelector('dialog[open]')) return;
        event.preventDefault();
        skip();
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
    if (Platform.OS === 'android') {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => { skip(); return true; });
      return () => sub.remove();
    }
  }, [pathname, skip, step]);

  return <TourContext.Provider value={{ step, offer, firstVisit, begin, next, skip, startLesson }}>{children}</TourContext.Provider>;
}
