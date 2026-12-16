// Learn remembers the last map the learner opened, not a new Home course.
// Looking through the topic index is local; only opening this map saves course/v1.
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Platform, Pressable, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useTour } from '@/home/TourContext';
import { TourSpotlight } from '@/home/TourSpotlight';
import { levelIdOf } from '@/content/course';
import { MECHANICS_ID } from '@/content/courses';
import { CourseMap } from '@/map/CourseMap';
import { CoursePicker } from '@/map/CoursePicker';
import { TopicIndex } from '@/map/TopicIndex';
import { loadCourseId, saveCourseId } from '@/session/storage';
import { useCourseState } from '@/session/useCourseState';
import { ProgressReadError } from '@/ui/ProgressReadError';
import { useTheme } from '@/theme/ThemeContext';
import { feedback } from '@/ui/feedback';
import { ScreenEnter } from '@/ui/motion';

type Panel = 'loading' | 'catalog' | 'topics' | 'mapTopics' | 'map';

export default function Learn() {
  const { palette: p } = useTheme();
  const tour = useTour();
  const guided = tour.step === 'learn';
  const { level } = useLocalSearchParams<{ level?: string }>();
  // The static /learn HTML has no query. Match its first paint even on a deep link.
  const [ordinary, setPanel] = useState<Panel>('loading');
  const [topic, setTopic] = useState<string>();
  const [moved, setMoved] = useState(false);
  // The index can replace the drum entirely: carry the lesson ID, not an
  // offset that would be wrong after a resize. Tour browsing is a separate visit.
  const selected = useRef<string>(undefined);
  const preview = useRef<string>(undefined);
  const [tourPanel, setTourPanel] = useState<'catalog' | 'map'>();
  const panel = guided && ordinary !== 'loading'
    ? tourPanel ?? (ordinary === 'map' ? 'map' : 'catalog') : ordinary;
  useEffect(() => {
    if (!guided) { setTourPanel(undefined); preview.current = undefined; }
  }, [guided]);
  const topicsRef = useRef<ComponentRef<typeof Pressable>>(null);
  const restoreFocus = useRef(false);
  const focusResult = useRef(false);
  useEffect(() => {
    if (guided || !restoreFocus.current || (panel !== 'map' && panel !== 'catalog')) return;
    restoreFocus.current = false;
    if (Platform.OS === 'web' && topicsRef.current instanceof HTMLElement) {
      topicsRef.current.focus({ preventScroll: true });
    }
  }, [panel, guided]);
  // One snapshot for the shelf, topic list and drum. A mounted drum keeps its
  // place on blur, but cannot consume a new link using the previous visit's data.
  const [read, setRead] = useState<'loading' | 'ready' | 'stale' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const onRead = useCallback((ready: boolean) => {
    setRead(prev => ready ? 'ready' : prev === 'ready' ? 'stale' : prev);
  }, []);
  const onProgressError = useCallback(() => setRead('error'), []);
  const state = useCourseState(onRead, { onProgressError, attempt, browsing: true });

  useEffect(() => {
    loadCourseId().then(id => setPanel(current =>
      current !== 'loading' ? current : id === MECHANICS_ID ? 'map' : 'catalog',
    ));
  }, []);
  useEffect(() => {
    // Wait for the actual route before mounting the drum. It consumes the level
    // once; clearing the query must not unmount it or discard its selected lesson.
    if (level) setPanel('map');
  }, [level]);

  const back = useCallback(() => {
    if (guided) { setTourPanel('catalog'); return; }
    if (level) router.setParams({ level: undefined, completed: undefined });
    restoreFocus.current = panel === 'topics' || panel === 'mapTopics';
    setMoved(true);
    setPanel(panel === 'mapTopics' ? 'map' : 'catalog');
  }, [guided, level, panel]);

  useFocusEffect(useCallback(() => {
    if (panel === 'loading' || panel === 'catalog') return;
    if (Platform.OS === 'web') {
      const key = (e: KeyboardEvent) => {
        if (e.key !== 'Escape' || e.defaultPrevented || e.repeat || e.isComposing) return;
        e.preventDefault();
        back();
      };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  }, [back, panel]));

  const browse = () => {
    setMoved(true);
    if (panel === 'map' && selected.current) setTopic(levelIdOf(selected.current));
    setPanel(panel === 'map' ? 'mapTopics' : 'topics');
  };

  const openMap = (lessonId?: string) => {
    if (guided) { feedback.pick(); setTourPanel('map'); return; }
    // A named result moves the selector, never bypasses the dock's launch
    // guard. Opening the cover without a target still goes to Next.
    focusResult.current = !!lessonId && Platform.OS === 'web' && window.matchMedia('(pointer: fine)').matches;
    selected.current = lessonId;
    if (lessonId) setTopic(levelIdOf(lessonId));
    void saveCourseId(MECHANICS_ID);
    setMoved(true);
    setPanel('map');
  };

  const openTopic = (levelId: string) => {
    void saveCourseId(MECHANICS_ID);
    focusResult.current = Platform.OS === 'web' && window.matchMedia('(pointer: fine)').matches;
    setTopic(levelId);
    router.setParams({ level: levelId, completed: undefined });
  };

  if (read === 'error') return <View style={{ flex: 1 }}>
    {guided && <TourSpotlight step="learn" cue="The map couldn’t load." onSkip={tour.skip} insetTop
      next={{ label: 'Next: Practice', onPress: () => tour.next('learn') }} />}
    <ProgressReadError onRetry={() => { setRead('loading'); setAttempt(n => n + 1); }} />
  </View>;
  if (panel === 'loading' || read === 'loading' || !state.loaded) return <View style={{ flex: 1, backgroundColor: p.page }} />;
  return (
    <View style={{ flex: 1, backgroundColor: p.page }}>
      {guided && <TourSpotlight step="learn" insetTop onSkip={tour.skip}
        cue={panel === 'map' ? 'Browse lessons here.' : 'Open the map.'}
        next={panel === 'map' ? { label: 'Next: Practice', onPress: () => tour.next('learn') } : undefined} />}
      <ScreenEnter key={guided ? `tour-${panel}` : panel} still={guided ? !tourPanel : !moved} from={panel === 'catalog' ? -16 : 16}>
      {panel === 'catalog' ? (
        <CoursePicker guided={guided} state={state} onOpen={() => openMap()} onTopics={browse} topicsRef={topicsRef} />
      ) : panel === 'topics' || panel === 'mapTopics' ? (
        <TopicIndex state={state} selected={topic} onBrowse={setTopic} onSelect={openTopic} onBack={back}
          fromMap={panel === 'mapTopics'} onLesson={openMap} />
      ) : (
        <CourseMap guided={guided} state={state} readOnFocus={read === 'ready'} onBack={back}
          selected={guided ? preview : selected} focusResult={focusResult} onTopics={guided ? undefined : browse} topicsRef={topicsRef} />
      )}
      </ScreenEnter>
    </View>
  );
}
