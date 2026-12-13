// Learn remembers the last map the learner opened, not a new Home course.
// Looking through the topic index is local; only opening this map saves course/v1.
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Platform, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { MECHANICS_ID } from '@/content/courses';
import { CourseMap } from '@/map/CourseMap';
import { CoursePicker } from '@/map/CoursePicker';
import { TopicIndex } from '@/map/TopicIndex';
import { loadCourseId, saveCourseId } from '@/session/storage';
import { useCourseState } from '@/session/useCourseState';
import { ProgressReadError } from '@/ui/ProgressReadError';
import { useTheme } from '@/theme/ThemeContext';
import { ScreenEnter } from '@/ui/motion';

type Panel = 'loading' | 'catalog' | 'topics' | 'map';

export default function Learn() {
  const { palette: p } = useTheme();
  const { level } = useLocalSearchParams<{ level?: string }>();
  // The static /learn HTML has no query. Match its first paint even on a deep link.
  const [panel, setPanel] = useState<Panel>('loading');
  const [topic, setTopic] = useState<string>();
  const [moved, setMoved] = useState(false);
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
    if (level) router.setParams({ level: undefined, completed: undefined });
    setMoved(true);
    setPanel('catalog');
  }, [level]);

  useFocusEffect(useCallback(() => {
    if (panel !== 'topics' && panel !== 'map') return;
    if (Platform.OS === 'web') {
      const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) back(); };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  }, [back, panel]));

  const openMap = (levelId?: string) => {
    void saveCourseId(MECHANICS_ID);
    setMoved(true);
    if (levelId) {
      setTopic(levelId);
      router.setParams({ level: levelId, completed: undefined });
    } else {
      setPanel('map');
    }
  };

  if (read === 'error') return <ProgressReadError onRetry={() => {
    setRead('loading');
    setAttempt(n => n + 1);
  }} />;
  if (panel === 'loading' || read === 'loading' || !state.loaded) return <View style={{ flex: 1, backgroundColor: p.page }} />;
  return (
    <ScreenEnter key={panel} still={!moved} from={panel === 'catalog' ? -16 : 16}>
      {panel === 'catalog' ? (
        <CoursePicker state={state} onOpen={() => openMap()} onTopics={() => { setMoved(true); setPanel('topics'); }} />
      ) : panel === 'topics' ? (
        <TopicIndex state={state} selected={topic} onBrowse={setTopic} onSelect={openMap} onBack={back} />
      ) : (
        <CourseMap state={state} readOnFocus={read === 'ready'} onBack={back} />
      )}
    </ScreenEnter>
  );
}
