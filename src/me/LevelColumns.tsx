// One set of six keys moves from the isometric tray to the open section's header.
import { useEffect, useMemo, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { TourBracket } from '@/home/TourSpotlight';
import { levelColumns } from '@/art/progress3d';
import { svg } from '@/art/svg';
import { uiIcon } from '@/art/uiIcons';
import { SvgXml } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TAB_BAR_HEIGHT } from '@/ui/TabBar';
import { CONTENT_MAX } from '@/lesson/Frame';
import { rowPlaces } from '@/session/me';
import type { LevelEvidence } from './lessonEvidence';
import { useTheme } from '@/theme/ThemeContext';
import { darkSolidTones, font, levelColors, solidTones } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const STYLE = { slab: 7, edge: 4, move: 5, give: 3 };
const glyphs: Record<string, string> = {
  motion: '<path d="M3 16Q11 2 21 12"/><circle cx="11" cy="8" r="2" fill="currentColor"/><path d="M4 20h15"/>',
  forces: '<path d="M3 14h17m-6-5 6 5-6 5M4 7h3m-4 3h7"/>',
  'momentum-moments': '<path d="m3 13 18-5m-8 3 4 8H8zM6 4v6m-2-2 2 2 2-2"/>',
  energy: '<path d="M2 12h3l2-5 3 10 3-10 3 10 2-5h4"/>',
  fluids: '<path d="M12 3C10 7 6 10 6 15a6 6 0 0 0 12 0c0-5-4-8-6-12Z"/><path d="M9 15a3 3 0 0 0 3 3"/>',
  materials: '<path d="M10 5h4v4l-1 1v4l1 1v4h-4v-4l1-1v-4l-1-1ZM6 10H2m2-2-2 2 2 2m14-2h4m-2-2 2 2-2 2"/>',
};
const glyph = (id: string) => svg(24, 24, `<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${glyphs[id] ?? ''}</g>`);
const shortLabel = (title: string) => title.replace(' and ', ' & ');

type Props = {
  counts: LevelEvidence[];
  tourMotion?: boolean;
  chosen: string | null;
  open: SharedValue<number>;
  onChoose: (levelId: string | null) => void;
  onLabelRef: (id: string, node: ComponentRef<typeof Pressable> | null) => void;
};

export function LevelColumns({ counts, chosen, open, onChoose, onLabelRef, tourMotion = false }: Props) {
  const { palette: p, dark, level } = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const room = Math.max(0, Math.min(width - 32, CONTENT_MAX));
  const narrow = room < 264;
  const [largeLabel, setLargeLabel] = useState(false);
  const nativeLarge = fontScale >= 1.4 && width < 410;
  // Browser text scaling can leave fontScale at 1. Read a one-line label
  // so long topic names use their full width instead of breaking mid-word.
  const oneColumn = width < 410 && (nativeLarge || largeLabel);
  const themes = dark ? darkSolidTones : solidTones;
  const art = useMemo(() => levelColumns(counts.map(c => ({
    id: c.id, total: c.total, done: c.done, ...themes.levels[c.id],
  })), themes.slab), [counts, themes]);

  const reduced = useReducedMotionPref();
  const [pressed, setPressed] = useState<string | null>(null);
  const [labelsHeight, setLabelsHeight] = useState(0);
  const [page, setPage] = useState(0);
  const expanded = chosen !== null;
  const labelPageSize = nativeLarge ? (height < 650 ? 2 : 3) : counts.length;
  const labelCount = Math.ceil(counts.length / labelPageSize);
  const at = Math.min(page, labelCount - 1);
  const visibleLabels = counts.slice(at * labelPageSize, (at + 1) * labelPageSize);

  const fullW = room;
  const kx = fullW / art.width;
  // Let the tray get shallower instead of crowding its six touch bands.
  const budget = height - safe.top - safe.bottom - TAB_BAR_HEIGHT - 77
    - Math.ceil((oneColumn ? 180 : 218) * fontScale);
  // At high text zoom on a short phone the guide occupies a second line.
  // Reserve room for all six real topics before stretching the illustration.
  const shortTour = tourMotion && oneColumn && height < 650;
  const drawH = Math.min(art.height * kx, Math.max(108, budget), shortTour ? 87 : oneColumn ? 111 : height < 650 ? 145 : 226);
  const ky = drawH / art.height;
  const head = 10;
  const apart = narrow ? 92 : head + drawH;
  const flat = narrow ? 92 : 56;
  const rowScale = Math.min(.95, 29 / Math.max(1, ...art.columns.map(c => (c.base - c.top) * ky)));
  const targetW = narrow ? room / 3 : room / counts.length;
  const row = rowPlaces(counts.length, room, art.column * kx, rowScale, Math.min(44, targetW));
  const flatX = (i: number) => narrow ? (i % 3 + .5) * targetW : row.xs[i];
  const flatY = (i: number) => narrow ? 32 + Math.floor(i / 3) * 44 : 39;
  const keyName = (c: (typeof counts)[number]) => `${c.title}, ${c.done} of ${c.total} lessons done. View results`;
  const press = (id: string) => ({
    onPressIn: () => setPressed(id),
    onPressOut: () => setPressed(null),
    onPress: () => { feedback.pick(); onChoose(chosen === id ? null : id); },
  });

  const frame = useAnimatedStyle(() => ({ height: apart + (flat - apart) * open.get() }));
  const slope = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - open.get() / .4),
    transform: [{ translateY: -open.get() * (apart - flat) * .5 }] }));
  const plate = useAnimatedStyle(() => ({ opacity: Math.max(0, (open.get() - .6) / .4) }));
  const labelsAnim = useAnimatedStyle(() => ({ height: labelsHeight ? labelsHeight * (1 - open.get()) : undefined,
    opacity: Math.max(0, 1 - open.get() / .4) }));

  return (
    <View>
      <Animated.View testID="me-columns-frame" style={[styles.frame, { width: room }, frame]}>
        {!narrow && <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: head }, slope]}>
          <TrayArt xml={art.slab} width={fullW} height={drawH} />
        </Animated.View>}
        {!narrow && <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: row.left, width: row.right - row.left, top: flatY(0) - STYLE.slab }, plate]}>
          <View style={[styles.plateTop, { backgroundColor: themes.slab.top }]} />
          <View style={[styles.plateEdge, { backgroundColor: themes.slab.left }]} />
        </Animated.View>}
        {art.columns.map((c, i) => {
          const id = counts[i].id, color = level(levelColors[id]);
          const foot = { x: c.cx * kx, y: head + c.base * ky };
          const isChosen = chosen === id;
          return (
            <Placed key={id} open={open} scale={rowScale} width={room} height={apart} from={foot} to={{ x: flatX(i), y: flatY(i) }} alreadyRow={narrow}>
              <Raised up={isChosen} down={pressed === id} reduced={reduced}>
                <View style={{ position: 'absolute', left: 0, top: head }}>
                  <View collapsable={false} testID={'me-column-art-' + id} style={{ position: 'absolute', left: c.cx*kx, top: c.base*ky, width: 1, height: 1 }} />
                  <TrayArt xml={c.xml} width={fullW} height={drawH} />
                  <View style={{ position: 'absolute', left: c.cx * kx - 10, top: (c.top + (c.base - c.top) * .45) * ky - 8 }}>
                    <Art xml={glyph(id)} width={20} color={dark ? p.ink : color.lip} />
                  </View>
                </View>
              </Raised>
            </Placed>
          );
        })}
        {art.columns.map((c, i) => {
          const item = counts[i], id = item.id;
          const rowW = Math.min(targetW, Math.max(44, art.column*kx*rowScale));
          const from = { left: i * (room / counts.length), width: room / counts.length,
            top: Math.max(0, head + c.top*ky - 4), h: Math.max(44, (c.bottom-c.top)*ky + 4) };
          const to = { left: flatX(i) - rowW/2, width: rowW, top: narrow ? Math.floor(i/3)*44 : 0, h: narrow ? 44 : flat };
          return <Target key={id} id={id} name={keyName(item)} selected={chosen === id} expanded={expanded}
            open={open} from={narrow ? to : from} to={to} {...press(id)} />;
        })}
        {expanded && <Animated.View pointerEvents="none" style={[{
          position: 'absolute', top: flatY(counts.findIndex(c => c.id === chosen)) + 11,
          left: flatX(counts.findIndex(c => c.id === chosen)) - 10, width: 20, height: 3,
          backgroundColor: p.select, borderRadius: 2,
        }, plate]} />}
      </Animated.View>
      <Animated.View style={[styles.labelPanel, labelsAnim]} pointerEvents={expanded ? 'none' : 'auto'}
        aria-hidden={expanded} accessibilityElementsHidden={expanded} importantForAccessibility={expanded ? 'no-hide-descendants' : 'auto'}>
        <View onLayout={e => setLabelsHeight(e.nativeEvent.layout.height)}>
          <View testID="me-topic-labels" style={styles.labels}>
            {visibleLabels.map(c => (
              <Pressable key={c.id} ref={node => { onLabelRef(c.id, node); }} accessibilityRole="button" accessibilityLabel={keyName(c)}
                accessibilityState={{ expanded: false }} testID={'me-topic-label-' + c.id}
                {...press(c.id)}
                style={({ pressed }) => [styles.label, shortTour && styles.shortLabel, { width: oneColumn ? '100%' : '49%',
                  borderTopColor: p.line, opacity: pressed ? .7 : 1 }]}>
                <Art xml={glyph(c.id)} width={21} color={level(levelColors[c.id]).text} />
                <Text onLayout={c.id === counts[0].id ? e => setLargeLabel(e.nativeEvent.layout.height > 27) : undefined}
                  style={[styles.labelText, { color: p.ink }]}>{shortLabel(c.title)}</Text>
                <Art xml={uiIcon('forward')} width={14} color={p.muted} />
                {tourMotion && c.id === 'motion' && !expanded && <TourBracket step="me" target="motion" inset={1} />}
              </Pressable>
            ))}
          </View>
          {labelCount > 1 && <View style={styles.pager}>
            <Pressable accessibilityRole="button" accessibilityLabel="Previous topics" disabled={at <= 0}
              onPress={() => setPage(at - 1)} style={styles.pageKey}>
              <Art xml={uiIcon('back')} width={18} color={at <= 0 ? p.lineStrong : p.ink} />
            </Pressable>
            <Text style={[styles.pageText, { color: p.muted }]}>{at + 1} of {labelCount}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Next topics" disabled={at >= labelCount - 1}
              onPress={() => setPage(at + 1)} style={styles.pageKey}>
              <Art xml={uiIcon('forward')} width={18} color={at >= labelCount - 1 ? p.lineStrong : p.ink} />
            </Pressable>
          </View>}
        </View>
      </Animated.View>
    </View>
  );
}

function TrayArt({ xml, width, height }: { xml: string; width: number; height: number }) {
  // react-native-svg reads this from the XML root, so keep the size supplied below and the viewBox intact.
  return <SvgXml xml={xml.replace('<svg ', '<svg preserveAspectRatio="none" ')} width={width} height={height} />;
}

type Box = { left: number; top: number; width: number; h: number };
function Target({ id, name, selected, expanded, open, from, to, ...press }: {
  id: string; name: string; selected: boolean; expanded: boolean; open: SharedValue<number>;
  from: Box; to: Box; onPressIn: () => void; onPressOut: () => void; onPress: () => void;
}) {
  const style = useAnimatedStyle(() => {
    const x = open.get();
    return { left: from.left + (to.left-from.left)*x, top: from.top + (to.top-from.top)*x,
      width: from.width + (to.width-from.width)*x, height: from.h + (to.h-from.h)*x };
  });
  return (
    <AnimatedPressable testID={'me-column-target-' + id} accessible={expanded} accessibilityRole={expanded ? 'button' : undefined}
      aria-hidden={!expanded} tabIndex={expanded ? 0 : -1}
      importantForAccessibility={expanded ? 'yes' : 'no'}
      accessibilityLabel={name} accessibilityState={{ expanded: selected }}
      style={[styles.target, style]} {...press} />
  );
}

type Spot = { x: number; y: number };
function Placed({ open, scale, width, height, from, to, alreadyRow, children }: {
  open: SharedValue<number>; scale: number; width: number; height: number; from: Spot; to: Spot; alreadyRow: boolean; children: ReactNode;
}) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const style = useAnimatedStyle(() => {
    const k = alreadyRow ? 1 : open.get();
    return { transform: [{ translateX: dx*k }, { translateY: dy*k }, { scale: 1-(1-scale)*k }] };
  });
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width, height,
    transformOrigin: `${from.x}px ${from.y}px` }, style]}>{children}</Animated.View>;
}

function Raised({ up, down, reduced, children }: { up: boolean; down: boolean; reduced: boolean; children: ReactNode }) {
  const y = useSharedValue(0);
  useEffect(() => {
    const next = (up ? -STYLE.move : 0) + (down ? STYLE.give : 0);
    y.set(reduced ? next : withTiming(next, { duration: down ? 75 : 135, easing: Easing.out(Easing.cubic) }));
  }, [down, reduced, up, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  frame: { alignSelf: 'center', overflow: 'hidden' },
  target: { position: 'absolute' },
  plateTop: { height: STYLE.slab * 2, borderTopLeftRadius: 10, borderTopRightRadius: 10 },
  plateEdge: { height: STYLE.edge, borderBottomLeftRadius: 10, borderBottomRightRadius: 10 },
  labelPanel: { overflow: 'hidden' },
  labels: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', paddingTop: 9 },
  label: { flexDirection: 'row', alignItems: 'center', minHeight: 47, gap: 7, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth },
  shortLabel: { minHeight: 44, paddingVertical: 2 },
  labelText: { flex: 1, minWidth: 0, fontFamily: font.bodySemi, fontSize: 16, lineHeight: 20 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pageKey: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  pageText: { fontFamily: font.body, fontSize: 15 },
});
