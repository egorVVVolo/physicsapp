import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { accelerationGraphPilot as lesson } from '@/content/motion/acceleration-graph-pilot';
import { Frame } from '@/lesson/Frame';
import { LessonPlayer } from '@/lesson/LessonPlayer';
import { ToolButton } from '@/lesson/motion/Controls';
import { Body, Prompt, Title } from '@/lesson/text';
import { skillCheckScore, trippedUp } from '@/session/breakdown';
import { startState, type LessonState } from '@/session/logic';
import { loadProgress, saveProgress } from '@/session/storage';
import { useTheme } from '@/theme/ThemeContext';
import { MainButton } from '@/ui/parts';

const fresh = () => ({ ...startState, lastAt: Date.now() });

export default function AccelerationGraphRoute() {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<LessonState>();
  const [started, setStarted] = useState(false);

  useEffect(() => {
    let active = true;
    loadProgress(lesson).then(saved => {
      if (!active) return;
      setState(saved ? { ...saved.state, lastAt: Date.now() } : fresh());
      if (saved) setStarted(true);
    });
    return () => { active = false; };
  }, []);

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/learn', params: { level: 'motion' } });
  };
  const update = (s: LessonState) => {
    setState(s);
    // This preview never calls the regular completion, streak, history or review writers.
    void saveProgress(lesson, s);
  };

  if (state && started && !state.finished) return <LessonPlayer lesson={lesson} state={state} onChange={update} onClose={close} />;

  const score = state?.finished ? skillCheckScore(lesson, state) : undefined;
  const misses = state?.finished ? trippedUp(lesson, state).filter(miss => lesson.skillCheck.some(screen => screen.id === miss.id)) : [];

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: p.page }]}>
      {state && (score ? (
        <Frame footer={<MainButton label="Done" onPress={close} />}>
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
          <Body style={{ color: p.muted }}>Motion pilot · About 8 min</Body>
          <Title>{lesson.title}</Title>
          <Body>Advance a cart one second at a time, then use an acceleration graph to work out when a different rover turns.</Body>
          <Body>Keep paper handy for a sketch. This preview keeps its own progress, separate from your course.</Body>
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
