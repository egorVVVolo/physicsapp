import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { accelerationGraphPilot as lesson } from '@/content/motion/acceleration-graph-pilot';
import { Frame } from '@/lesson/Frame';
import { IntroDrawing } from '@/lesson/IntroDrawing';
import { LessonPlayer } from '@/lesson/LessonPlayer';
import { ToolButton } from '@/lesson/motion/Controls';
import { Body, Prompt, Title } from '@/lesson/text';
import { skillCheckScore, trippedUp } from '@/session/breakdown';
import { startState, type LessonState } from '@/session/logic';
import { loadProgress, saveProgress } from '@/session/storage';
import { useTheme } from '@/theme/ThemeContext';
import { MainButton } from '@/ui/parts';
import { FinishStatus, ProgressReadError } from '@/ui/ProgressReadError';
import { useCheckedSave } from '@/ui/useCheckedSave';

const fresh = () => ({ ...startState, lastAt: Date.now() });

export default function AccelerationGraphRoute() {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<LessonState>();
  const [started, setStarted] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const save = useCheckedSave();

  useEffect(() => {
    let active = true;
    loadProgress(lesson, true).then(saved => {
      if (!active) return;
      setState(saved ? { ...saved.state, lastAt: Date.now() } : fresh());
      if (saved) setStarted(true);
    }).catch(() => { if (active) setUnavailable(true); });
    return () => { active = false; };
  }, [attempt]);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/learn', params: { level: 'motion' } });
  };
  const update = (s: LessonState) => {
    if (save.pending()) return;
    if (s.finished) {
      // The pilot is deliberately isolated from course grades and streaks.
      // Keep exactly this attempt on a failed write; retry must not regrade.
      save.start(async () => {
        await saveProgress(lesson, s, true);
        setState(s);
      });
      return;
    }
    setState(s);
    void saveProgress(lesson, s);
  };

  if (unavailable) return <ProgressReadError onBack={close} onRetry={() => {
    setUnavailable(false);
    setAttempt(value => value + 1);
  }} />;
  if (save.phase !== 'idle') return <FinishStatus phase={save.phase} onBack={close} onRetry={save.retry} />;
  if (state && started && !state.finished) return <LessonPlayer lesson={lesson} state={state} onChange={update} onClose={close} />;

  const score = state?.finished ? skillCheckScore(lesson, state) : undefined;
  const misses = state?.finished ? trippedUp(lesson, state).filter(miss => lesson.skillCheck.some(screen => screen.id === miss.id)) : [];

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: p.page }]}>
      {state && (score ? (
        <Frame center footer={<MainButton label="Done" onPress={close} />}>
          <Title>Pilot complete</Title>
          <Prompt>{`Skill check · ${score.earned} / ${score.available} marks`}</Prompt>
          <Body>{lesson.recap.text}</Body>
          {misses.map(miss => <View key={miss.id} style={[styles.note, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
            <Body>{`You entered: ${miss.picked ?? 'no answer'}`}</Body>
            <Body>{miss.note}</Body>
          </View>)}
          <Body>This preview has not changed your Motion score or review schedule.</Body>
          <ToolButton label="Try the pilot again" onPress={() => update(fresh())} />
        </Frame>
      ) : (
        <Frame center footer={<MainButton label="Start pilot" onPress={() => { setState(fresh()); setStarted(true); }} />}>
          <IntroDrawing id="velocity-graph" />
          <View style={{ gap: 6 }}>
            <Body style={{ color: p.muted, fontSize: 16, lineHeight: 22 }}>Motion pilot · 8 min · Separate score</Body>
            <Title>{lesson.title}</Title>
          </View>
          <Body>Track a cart second by second. Then sketch a rover’s velocity on paper to find when it turns.</Body>
          <ToolButton label="Back" onPress={close} />
        </Frame>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  note: { borderWidth: 1, borderRadius: 12, padding: 14, gap: 8 },
});
