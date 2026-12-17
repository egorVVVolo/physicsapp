// The desktop study bench pairs the course's six original keys with a live results sheet.
import { useEffect, useMemo, useState, type ComponentRef, type ReactNode, type RefObject } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path, SvgXml } from 'react-native-svg';
import { TourBracket } from '@/home/TourSpotlight';
import { levelColumns, type ColumnPlace } from '@/art/progress3d';
import { uiIcon } from '@/art/uiIcons';
import { useTheme } from '@/theme/ThemeContext';
import { darkSolidTones, font, levelColors, solidTones } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import type { latestMarkedResult, LevelEvidence } from './lessonEvidence';

type Props = {
  top: number;
  tourMotion?: boolean;
  evidence: { levels: LevelEvidence[]; done: number; total: number } | null;
  picked: string | null;
  onPick: (id: string | null) => void;
  titleRef: RefObject<ComponentRef<typeof Pressable> | null>;
  onBack: () => void;
  viewingSummary: boolean;
  viewingRecent: boolean;
  recent: ReturnType<typeof latestMarkedResult>;
  onRecent: () => void;
  onLabelRef: (id: string, node: ComponentRef<typeof Pressable> | null) => void;
  toolbar: ReactNode;
  target: ReactNode;
  recovery: ReactNode;
  results: ReactNode;
};

export function DesktopMe({
  top, tourMotion, evidence, picked, onPick, titleRef, onBack, viewingSummary, viewingRecent, recent, onRecent, onLabelRef, toolbar, target, recovery, results,
}: Props) {
  const { palette: p, dark, level } = useTheme();
  const { height } = useWindowDimensions();
  const short = height < 670;
  const subject = evidence?.levels.find(item => item.id === picked);
  const color = subject ? level(levelColors[subject.id]) : null;
  return (
    <ScrollView testID="me-overflow-scroll" bounces={false} contentContainerStyle={styles.fill}>
      <View testID="me-desktop" style={[styles.shell, { paddingTop: top + (short ? 17 : 23) }]}>
        {toolbar && <View style={[styles.toolbar, short && styles.shortToolbar]}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Me</Text>
          {toolbar}
        </View>}
        {recovery && <View style={styles.recovery}>{recovery}</View>}
        {!!evidence && <View style={styles.bench}>
          <View style={styles.course}>
            {(toolbar || !short) && <View style={styles.line}>
              <View style={styles.name}>
                <Text accessibilityRole="header" aria-level={2} style={[styles.courseTitle, { color: p.ink }]}>Mechanics and Materials</Text>
                <Text style={[styles.body, { color: p.muted }]}>Edexcel IAL · Unit 1</Text>
              </View>
              <View style={styles.counter}>
                <Text style={[styles.number, { color: p.ink }]}>{evidence.done}<Text style={{ color: p.muted }}>/{evidence.total}</Text></Text>
                <Text style={[styles.caption, { color: p.muted }]}>lessons done</Text>
              </View>
            </View>}
            <DesktopKeys tourMotion={tourMotion} counts={evidence.levels} chosen={picked} onPick={onPick} onLabelRef={onLabelRef} />
            {target && <View style={[styles.target, { borderTopColor: p.line }]}>{target}</View>}
          </View>
          <View testID="me-desktop-results" style={[styles.sheet, { backgroundColor: p.paper }, !dark && { borderWidth: 1, borderColor: p.line }]}>
            {subject && color ? <>
              <View style={[styles.sheetHead, { borderBottomColor: p.line }]}>
                <Pressable ref={titleRef} testID="me-topic-back" accessibilityRole="button"
                  accessibilityLabel={viewingSummary ? 'Close level' : viewingRecent ? 'Back to Me' : 'Back to lesson results'} onPress={onBack}
                  style={({ pressed }) => [styles.back, { opacity: pressed ? .65 : 1 }]}>
                  <Art xml={uiIcon('back')} width={21} color={p.ink} />
                </Pressable>
                <View style={styles.name}>
                  <Text accessibilityRole="header" aria-level={2} style={[styles.detailTitle, { color: p.ink }]}>{subject.title}</Text>
                  <Text style={[styles.body, { color: color.text }]}>{subject.done} of {subject.total} done</Text>
                </View>
              </View>
              <View style={styles.resultBody}>{results}</View>
            </> : recent ? <View style={styles.recent}>
              <Text accessibilityRole="header" aria-level={2} style={[styles.recentHeading, { color: p.ink }]}>Latest marked result</Text>
              <Pressable testID="me-recent-result" accessibilityRole="button"
                accessibilityLabel={`Open result for ${recent.title}, ${recent.earned} of ${recent.available} marks`}
                onPress={onRecent} style={({ pressed }) => [styles.recentButton, { borderColor: p.line, opacity: pressed ? .65 : 1 }]}>
                <View style={styles.recentCopy}>
                  <Text style={[styles.detailTitle, { color: p.ink }]}>{recent.title}</Text>
                  <Text style={[styles.body, { color: p.muted }]}>{recent.earned} of {recent.available} marks</Text>
                </View>
                <View style={styles.recentArrow} aria-hidden accessibilityElementsHidden pointerEvents="none">
                  <Art xml={uiIcon('forward')} width={21} color={p.forceText} />
                </View>
              </Pressable>
              <Text style={[styles.emptyCopy, { color: p.muted }]}>Choose a topic to see all its results.</Text>
            </View> : <View style={styles.empty}>
              <EmptySheet ink={p.muted} line={p.paperLine} accent={p.force} paper={p.paper} />
              <Text accessibilityRole="header" aria-level={2} style={[styles.detailTitle, { color: p.ink }]}>Lesson results</Text>
              <Text style={[styles.emptyCopy, { color: p.muted }]}>Pick a topic to see your lesson scores.</Text>
            </View>}
          </View>
        </View>}
      </View>
    </ScrollView>
  );
}

function DesktopKeys({ counts, chosen, onPick, onLabelRef, tourMotion }: {
  counts: LevelEvidence[]; chosen: string | null; onPick: (id: string | null) => void; onLabelRef: Props['onLabelRef']; tourMotion?: boolean;
}) {
  const { palette: p, dark, level } = useTheme();
  const tones = dark ? darkSolidTones : solidTones;
  const reduced = useReducedMotionPref();
  const [width, setWidth] = useState(0);
  const [largeLabel, setLargeLabel] = useState(false);
  const { height, fontScale } = useWindowDimensions();
  // Browser text zoom does not have to change fontScale or window width.
  const large = fontScale > 1.25 || largeLabel;
  const art = useMemo(() => levelColumns(counts.map(c => ({ id: c.id, total: c.total, done: c.done, ...tones.levels[c.id] })), tones.slab), [counts, tones]);
  const imageLimit = height < 670 ? large ? 88 : 134 : 164;
  const imageHeight = Math.round(Math.min(imageLimit, Math.max(100, width * .36)));
  const choose = (id: string) => { feedback.pick(); onPick(chosen === id ? null : id); };
  return (
    <View testID="me-desktop-topics" onLayout={({ nativeEvent: { layout } }) => setWidth(layout.width)} style={styles.topics}>
      {width > 0 && <View aria-hidden accessibilityElementsHidden
        style={[styles.sculpture, { height: imageHeight }]}>
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <DesktopArt xml={art.slab} width={width} height={imageHeight} />
          {art.columns.map((item, index) => (
            <DesktopKey key={counts[index].id} selected={chosen === counts[index].id} item={item}
              width={width} height={imageHeight} reduced={reduced} />
          ))}
        </View>
        {/* Keep the sculpture clickable without duplicating keyboard stops. */}
        <View style={[StyleSheet.absoluteFill, styles.plotTargets]}>
          {counts.map(c => <Pressable key={c.id} tabIndex={-1} accessible={false}
            onPress={() => choose(c.id)} style={styles.plotTarget} />)}
        </View>
      </View>}
      <View style={styles.keys}>
        {counts.map(c => {
          const selected = chosen === c.id;
          const color = level(levelColors[c.id]);
          return <Pressable key={c.id} ref={node => { onLabelRef(c.id, node); }}
            testID={'me-topic-label-' + c.id} accessibilityRole="button"
            accessibilityLabel={`${c.title}, ${c.done} of ${c.total} lessons done. View results`}
            accessibilityState={{ expanded: selected }} onPress={() => choose(c.id)}
            style={({ pressed }) => [styles.key, large && styles.largeKey,
              { borderColor: selected ? color.text : dark ? 'transparent' : p.line,
                backgroundColor: selected ? p.selectBg : dark ? p.paper : p.page, opacity: pressed ? .72 : 1 }]}>
            {tourMotion && c.id === 'motion' && <TourBracket step="me" target="motion" inset={2} />}
            <View aria-hidden style={[styles.keyDot, { backgroundColor: color.main }]} />
            <View style={[styles.keyCopy, large && styles.largeKeyCopy]}>
              <Text onLayout={c.id === 'motion' ? e => setLargeLabel(e.nativeEvent.layout.height > 30) : undefined}
                style={[styles.keyTitle, large && styles.largeKeyTitle, { color: p.ink }]}>{c.title.replace(' and ', ' & ')}</Text>
              <Text style={[styles.keyTotal, large && styles.largeKeyTotal, { color: selected ? color.text : p.muted }]}>{c.done}/{c.total}</Text>
            </View>
          </Pressable>;
        })}
      </View>
    </View>
  );
}

function DesktopKey({ item, width, height, selected, reduced }: {
  item: ColumnPlace; width: number; height: number; selected: boolean; reduced: boolean;
}) {
  const lift = useSharedValue(selected ? -6 : 0);
  useEffect(() => {
    const y = selected ? -6 : 0;
    lift.set(reduced ? y : withTiming(y, { duration: 180, easing: Easing.out(Easing.cubic) }));
  }, [lift, reduced, selected]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: lift.get() }] }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]}><DesktopArt xml={item.xml} width={width} height={height} /></Animated.View>;
}

function DesktopArt({ xml, width, height }: { xml: string; width: number; height: number }) {
  return <SvgXml xml={xml.replace('<svg ', '<svg preserveAspectRatio="none" ')} width={width} height={height} />;
}

function EmptySheet({ ink, line, accent, paper }: { ink: string; line: string; accent: string; paper: string }) {
  return <View style={styles.emptyArt} aria-hidden accessibilityElementsHidden pointerEvents="none">
    <Svg width={100} height={84} viewBox="0 0 100 84">
      <Path d="M37 67H21a4 4 0 0 1-4-4V23a4 4 0 0 1 4-4h39" stroke={line} strokeWidth={1.5} fill="none" />
      <Path d="M31 13h40l12 12v44H31a4 4 0 0 1-4-4V17a4 4 0 0 1 4-4Z" fill={paper} stroke={ink} strokeWidth={1.4} strokeLinejoin="round" />
      <Path d="M71 13v12h12 M40 37h30 M40 47h20 M40 57h22" stroke={line} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      <Circle cx={76} cy={62} r={8} fill={accent} />
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1 },
  shell: { flexGrow: 1, alignSelf: 'center', width: '100%', maxWidth: 1096, paddingHorizontal: 26, paddingBottom: 26 },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 23, minHeight: 44 },
  shortToolbar: { marginBottom: 10 },
  title: { fontFamily: font.display, fontSize: 40, lineHeight: 47 },
  recovery: { flex: 1, minHeight: 280 },
  bench: { flexGrow: 1, flexDirection: 'row', alignItems: 'stretch', gap: 30, minHeight: 405 },
  course: { flexGrow: 1, flexBasis: 440, flexShrink: 1, minWidth: 0, paddingVertical: 5, gap: 15 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  name: { flex: 1, minWidth: 0, gap: 3 },
  courseTitle: { fontFamily: font.display, fontSize: 29, lineHeight: 35, letterSpacing: -.55 },
  body: { fontFamily: font.body, fontSize: 18, lineHeight: 24 },
  counter: { alignItems: 'flex-end' },
  number: { fontFamily: font.displaySemi, fontSize: 30, lineHeight: 34, letterSpacing: -.8, fontVariant: ['tabular-nums'] },
  caption: { fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 22 },
  topics: { gap: 12 },
  sculpture: { position: 'relative' },
  plotTargets: { flexDirection: 'row' },
  plotTarget: { flex: 1, minWidth: 44, minHeight: 44 },
  keys: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 7 },
  key: { flexBasis: '31%', flexGrow: 1, maxWidth: '34%', minWidth: 0, minHeight: 52,
    flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 10, borderWidth: 1, paddingVertical: 6, paddingHorizontal: 10 },
  largeKey: { flexBasis: '46%', maxWidth: '50%' },
  keyDot: { flexShrink: 0, width: 8, height: 8, marginTop: 8, borderRadius: 4 },
  keyCopy: { flex: 1, minWidth: 0 },
  largeKeyCopy: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  largeKeyTitle: { minWidth: 0, flexShrink: 1 },
  largeKeyTotal: { flexShrink: 0 },
  keyTitle: { fontFamily: font.bodySemi, fontSize: 19, lineHeight: 24 },
  keyTotal: { fontFamily: font.body, fontSize: 17, lineHeight: 22, fontVariant: ['tabular-nums'] },
  target: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  sheet: { flexGrow: 1, flexBasis: 358, flexShrink: 1, minWidth: 0, minHeight: 405, borderRadius: 16, paddingHorizontal: 20, paddingTop: 12 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  back: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, marginLeft: -8 },
  detailTitle: { fontFamily: font.display, fontSize: 27, lineHeight: 33 },
  resultBody: { flex: 1, minHeight: 295, paddingTop: 12, paddingBottom: 10 },
  recent: { flex: 1, justifyContent: 'center', paddingVertical: 22, gap: 12 },
  recentHeading: { fontFamily: font.displaySemi, fontSize: 21, lineHeight: 27 },
  recentButton: { width: '100%', minHeight: 44, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth, gap: 8 },
  recentCopy: { flex: 1, minWidth: 0, gap: 4 },
  recentArrow: { flexShrink: 0, alignItems: 'center', justifyContent: 'center', width: 28 },
  empty: { flex: 1, minHeight: 300, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 18 },
  emptyArt: { marginBottom: 5 },
  emptyCopy: { fontFamily: font.body, fontSize: 18, lineHeight: 25, textAlign: 'center', maxWidth: 270 },
});
