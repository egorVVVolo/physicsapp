import { ReboundPractice } from '@/me/ReboundPractice';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { uiIcon } from '@/art/uiIcons';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { useDesktopAnswer } from '@/ui/desktop-answer';
import type { LessonEvidence, LevelEvidence } from './lessonEvidence';
import { anchorInResults, resultPages, type ResultsView } from './resultPages';
export { backInResults, overviewResults, type ResultsView } from './resultPages';

type Props = {
  level: LevelEvidence;
  view: ResultsView;
  onChange: (view: ResultsView) => void;
  reboundAction?: boolean;
  recommendation?: ReactNode;
  compactRecommendation?: ReactNode;
};

const statuses = { completed: 'Done · No score', 'in-progress': 'In progress', 'not-started': 'Not started', locked: 'Locked' };
const webHidden = Platform.OS === 'web' ? { visibility: 'hidden' } as ViewStyle : undefined;
const marks = (earned: number, available: number) => earned + '/' + available + (available === 1 ? ' mark' : ' marks');
const pressedStyle = ({ pressed }: { pressed: boolean }) => pressed ? { opacity: .65 } : undefined;

// Browser Back from a stacked route can leave an inert copy of Me mounted.
// Measuring it yields zero-sized labels, and its buttons cannot receive focus.
export function activeMeElement(testID: string) {
  return document.querySelector<HTMLElement>('[data-testid="' + testID + '"]:not([inert], [inert] *)');
}

function LessonRow({ lesson, open }: { lesson: LessonEvidence; open?: () => void }) {
  const { palette: p } = useTheme();
  const { title, status, score } = lesson;
  const desktop = useDesktopAnswer();
  const { height } = useWindowDimensions();
  const sub = score ? marks(score.earned, score.available) : statuses[status];
  const result = score && score.percent + '%';
  const content = (
    <View style={[styles.row, height >= 720 && styles.airyRow]}>
      <View style={styles.name}>
        <Text style={[styles.title, desktop && styles.desktopLabel, { color: p.ink }]}>{title}</Text>
        <Text style={[styles.sub, desktop && styles.desktopBody, { color: p.muted }]}>{sub}</Text>
      </View>
      {status === 'completed' && <View style={styles.end}>
        {!!score && <>
          {score.full ? <Art xml={uiIcon('check')} width={20} color={p.okText} />
            : score.earned > 0 ? <Svg width={16} height={16} viewBox="0 0 16 16">
              <Path d="M14 8 A6 6 0 1 1 8 2" stroke={p.muted} fill="none" strokeWidth={2} strokeLinecap="round" />
            </Svg> : <View style={[styles.circle, { borderColor: p.muted }]} />}
          <Text style={[styles.percent, { color: p.ink }]}>{result}</Text>
        </>}
        <Art xml={uiIcon('forward')} width={17} color={p.muted} />
      </View>}
    </View>
  );
  return open ? (
    <Pressable testID={'me-result-' + lesson.id} accessibilityRole="button"
      accessibilityLabel={[title, sub, result].filter(Boolean).join(', ')} onPress={open} style={pressedStyle}>
      {content}
    </Pressable>
  ) : content;
}

function Attempt({ lesson, compact }: { lesson: LessonEvidence; compact: boolean }) {
  const { palette: p } = useTheme();
  const { score } = lesson;
  const desktop = useDesktopAnswer();
  const unit = score?.parts.some(part => part.id.includes('.') || part.available > 1) ? 'part' : 'question';
  const body = [styles.body, desktop && styles.desktopBody, { color: p.muted }];
  return (
    <View style={[styles.attempt, compact && styles.attemptCompact]}>
      <Text accessibilityRole="header" testID="me-attempt-heading" style={[styles.attemptTitle, desktop && styles.desktopAttemptTitle, { color: p.ink }]}>{lesson.title}</Text>
      <Text style={body}>Last completed attempt</Text>
      {score ? <>
        <Text style={[styles.score, compact && styles.scoreCompact, desktop && styles.desktopLabel, { color: p.ink }]}>Final questions: {marks(score.earned, score.available)} · {score.percent}%</Text>
        {!score.full && <Text style={body}>
          {score.belowFull + ' ' + unit + (score.belowFull === 1 ? '' : 's') + (compact ? ' lost marks.' : ' below full marks.')}
        </Text>}
        {lesson.hasSelfAssessment && <Text style={body}>{compact ? 'Writing is self-marked.' : 'Written explanations use self-assessment.'}</Text>}
        {score.partial > 0 && <Text style={body}>{score.partial} {score.partial === 1 ? 'part' : 'parts'} {compact ? 'with partial credit.' : 'earned partial credit.'}</Text>}
      </> : <Text style={body}>No score was saved for this attempt.</Text>}
      {lesson.retrying && <Text style={body}>Retry in progress</Text>}
    </View>
  );
}

export function LessonResults(props: Props) {
  return <TopicResults key={props.level.id} {...props} />;
}

function TopicResults({ reboundAction, level, view, onChange, recommendation, compactRecommendation }: Props) {
  const { palette: p } = useTheme();
  const desktop = useDesktopAnswer();
  const { width, height } = useWindowDimensions();
  // On the short phone, save room for the review link with shorter copy and
  // spacing. The visit's marks and all assessment caveats remain readable.
  const compactDetail = width < 360 && height < 670 && !!compactRecommendation;
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const measure = (key: string) => (event: LayoutChangeEvent) => {
    const h = Math.ceil(event.nativeEvent.layout.height);
    setSizes(prev => prev[key] === h ? prev : { ...prev, [key]: h });
  };
  const { lessons } = level;
  const all = view.kind === 'all';
  const detail = view.kind === 'detail' && lessons.find(l => l.id === view.lessonId && l.status === 'completed');
  const notice = level.unlockBy ? 'Finish ' + level.unlockBy + ' first.'
    : !level.done ? 'Finish a lesson to see your marks.' : null;

  // Keep the first hidden lesson fixed when expanding, even though removing
  // the action creates more room. A resize re-finds the page by lesson id.
  const room = (sizes.viewport ?? 350) - (detail ? 0 : sizes.title ?? 32);
  const scope = detail ? detail.id : 'summary';
  const full = !all && recommendation ? sizes[scope + ':full'] ?? 104 : 0;
  const compact = compactRecommendation ? sizes[scope + ':compact'] ?? 50 : full;
  const { count, starts, compact: short } = resultPages({
    room, rows: lessons.map(l => sizes[l.id] ?? 56), splitAt: lessons.findIndex(l => l.id === view.firstHiddenId),
    more: sizes.more ?? 44, pager: sizes.pager ?? 44, notice: notice ? sizes.notice ?? 48 : 0, full, compact,
  });
  const [lastDetail, rememberDetail] = useState<ResultsView>();
  const anchorId = anchorInResults(view, lastDetail);
  const anchor = lessons.findIndex(l => l.id === anchorId);
  const page = Math.max(0, starts.findLastIndex(i => i <= anchor));
  const from = all ? starts[page] ?? 0 : 0;
  const to = all ? starts[page + 1] ?? lessons.length : count;
  const useCompact = detail ? compact < full && (sizes.attempt ?? 190) + full > room : short;
  const turn = (index: number) => {
    rememberDetail(undefined);
    onChange({ ...view, anchorId: lessons[starts[index]]?.id });
  };

  const viewport = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { viewport.current?.scrollTo({ y: 0, animated: false }); }, [view.kind, from]);
  const previous = useRef(view);
  useEffect(() => {
    if (view.kind !== 'all') rememberDetail(view.kind === 'detail' ? view : undefined);
    const prev = previous.current;
    previous.current = view;
    if (Platform.OS !== 'web' || prev.kind === view.kind) return;
    const target = prev.kind === 'detail' ? 'me-result-' + prev.lessonId
      : view.kind === 'summary' ? 'me-result-more' : 'me-topic-back';
    const frame = requestAnimationFrame(() => activeMeElement(target)?.focus());
    return () => cancelAnimationFrame(frame);
  }, [view]);

  const pagerButton = (back: boolean) => {
    const index = back ? page - 1 : page + 1;
    const disabled = index < 0 || index >= starts.length;
    return (
      <Pressable disabled={disabled} accessibilityState={{ disabled }} accessibilityRole="button"
        accessibilityLabel={back ? 'Previous page' : 'Next page'} onPress={() => turn(index)}
        style={({ pressed }) => [styles.arrow, { opacity: disabled ? .35 : pressed ? .65 : 1 }]}>
        <Art xml={uiIcon(back ? 'back' : 'forward')} width={22} color={p.ink} />
      </Pressable>
    );
  };

  const suggestion = !all && !!recommendation && <View key={String(useCompact)} onLayout={measure(scope + (useCompact ? ':compact' : ':full'))}>
    {useCompact ? compactRecommendation : recommendation}
  </View>;
  return (
    <ScrollView ref={viewport} testID="me-results" onLayout={measure('viewport')}
      bounces={false} alwaysBounceVertical={false} style={styles.viewport}
      onContentSizeChange={(_, h) => setSizes(prev => prev.content === h ? prev : { ...prev, content: h })}
      scrollEnabled={sizes.content > sizes.viewport + 1}>
      {detail ? <View onLayout={measure('attempt')}><Attempt lesson={detail} compact={compactDetail} /></View> : <>
        <Text accessibilityRole="header" style={[styles.heading, desktop && styles.desktopHeading, { color: p.ink }]} onLayout={measure('title')}>Lesson results</Text>
        {!all && !!notice && <Text onLayout={measure('notice')} style={[styles.body, desktop && styles.desktopBody, styles.notice, { color: p.muted }]}>{notice}</Text>}
        {lessons.map((lesson, i) => {
          // Measure at the real width even off the page. Only visible completed
          // rows become buttons; future lessons never get a fake tap target.
          const visible = i >= from && i < to;
          return (
            <View key={lesson.id} aria-hidden={!visible} accessibilityElementsHidden={!visible}
              importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
              style={!visible && [styles.hidden, webHidden]}>
              <View collapsable={false} onLayout={measure(lesson.id)} style={styles.measure}>
                <LessonRow lesson={lesson} open={visible && lesson.status === 'completed' ? () =>
                  onChange({ ...view, kind: 'detail', lessonId: lesson.id, returnTo: all ? 'all' : 'summary' }) : undefined} />
              </View>
            </View>
          );
        })}
        {!all && count < lessons.length && <Pressable testID="me-result-more" accessibilityRole="button"
          onLayout={measure('more')} style={({ pressed }) => [styles.more, pressedStyle({ pressed })]}
          onPress={() => onChange({ kind: 'all', firstHiddenId: lessons[count].id, anchorId: lessons[count].id })}>
          <Text style={[styles.title, desktop && styles.desktopLabel, styles.flexText, { color: p.muted }]}>Show all {lessons.length} lessons</Text>
          <Art xml={uiIcon('forward')} width={17} color={p.muted} />
        </Pressable>}
        {all && starts.length > 1 && <View onLayout={measure('pager')} style={styles.pager}>
          {pagerButton(true)}
          <Text accessibilityLiveRegion="polite" style={[styles.range, { color: p.muted }]}>
            {from + 1}{to > from + 1 ? '–' + to : ''} of {lessons.length}
          </Text>
          {pagerButton(false)}
        </View>}
      </>}
      {detail && detail.id === 'momentum' && detail.registered && detail.score && !detail.retrying
        ? <ReboundPractice fallback={suggestion} replace={reboundAction} />
        : suggestion}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  viewport: { flex: 1, minHeight: 0 },
  hidden: { height: 0, opacity: 0, overflow: 'hidden' },
  measure: { width: '100%', flexShrink: 0 },
  heading: { fontFamily: font.display, fontSize: 21, lineHeight: 26, paddingBottom: 5 },
  notice: { paddingBottom: 6 },
  row: { minHeight: 56, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 3, paddingVertical: 6 },
  airyRow: { paddingVertical: 13 },
  name: { flexGrow: 1, flexShrink: 1, flexBasis: '60%' },
  title: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
  sub: { fontFamily: font.body, fontSize: 15, lineHeight: 20 },
  end: { flexDirection: 'row', alignItems: 'center', gap: 5, marginLeft: 'auto' },
  percent: { fontFamily: font.displaySemi, fontSize: 21, lineHeight: 27, fontVariant: ['tabular-nums'] },
  circle: { width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
  more: { flexDirection: 'row', minHeight: 44, alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  flexText: { flexShrink: 1 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  range: { flexShrink: 1, fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, fontVariant: ['tabular-nums'] },
  arrow: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  attempt: { gap: 5, paddingTop: 4, paddingBottom: 15 },
  attemptCompact: { gap: 3, paddingBottom: 8 },
  attemptTitle: { fontFamily: font.displaySemi, fontSize: 23, lineHeight: 28 },
  score: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 24, marginTop: 8 },
  scoreCompact: { marginTop: 4 },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 22 },
  desktopHeading: { fontSize: 24, lineHeight: 30 },
  desktopAttemptTitle: { fontSize: 27, lineHeight: 33 },
  desktopLabel: { fontSize: 20, lineHeight: 26 },
  desktopBody: { fontSize: 18, lineHeight: 24 },
});
