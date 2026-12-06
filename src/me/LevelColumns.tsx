// The course in one picture: six columns on one slab, one per level, with one line of words under them. Each column is
// a button, and it shows it without crowding the screen: the columns hop one after another when the tab is opened, one
// small key stands over the level the learner is in, a touched column gives under the finger and the chosen one is
// pulled up out of the slab. Tapping a column chooses its level (its section opens below); tapping it again closes it.
// While a level is open, the diagonal levels out into a row, a fifth smaller, on a flat plate, and the key and the words
// fold away: that leaves the screen to the level's section.
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { levelColumns } from '@/art/progress3d';
import { CONTENT_MAX } from '@/lesson/Frame';
import { ROW_SCALE, courseCaption, rowPlaces } from '@/session/me';
import { levelCounts } from '@/session/progress';
import { useTheme } from '@/theme/ThemeContext';
import { darkSolidTones, font, levelColors, solidTones } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';

/** The one key over a column: its size and the gap to the column's top. */
const KEY = { width: 112, height: 38, gap: 10 };
/** How far the chosen column is pulled up, and how far a touched one gives. */
const LIFT = 26;
const GIVE = 4;
/** The plate under the row: how far its top reaches above and below the middle of a column's foot, and its thickness. */
const PLATE = { above: 20, below: 20, edge: 8 };
/** The room the words under the picture take, folded away while a level is open. */
const CAPTION_H = 56;

type Props = {
  finished: Set<string>;
  examDays: number | null;
  chosen: string | null;
  /** 0 closed … 1 a level is open: the page's one slide. */
  open: SharedValue<number>;
  onChoose: (levelId: string | null) => void;
};

export function LevelColumns({ finished, examDays, chosen, open, onChoose }: Props) {
  const { palette: p, dark, level } = useTheme();
  const reducedPref = useReducedMotionPref();
  // the picture takes the screen's width, almost edge to edge
  const room = Math.min(useWindowDimensions().width - 12, CONTENT_MAX + 28);
  const t = dark ? darkSolidTones : solidTones;
  const counts = levelCounts(finished);
  const art = useMemo(
    () =>
      levelColumns(
        counts.map((c) => ({ total: c.total, done: c.done, ...t.levels[c.levelId] })),
        t.slab,
      ),
    [finished, dark],
  );
  const caption = courseCaption(counts, examDays);

  const k = room / art.width;
  /** The key stands over the level being learned: the first one not finished. */
  const at = Math.max(0, counts.findIndex((c) => c.done < c.total));
  const keyTop = art.columns[at].top * k - KEY.gap - KEY.height;
  const keyLeft = Math.max(0, Math.min(room - KEY.width, art.columns[at].cx * k - KEY.width / 2));
  // room above the picture for a column pulled up, and for the key if it stands higher than the picture
  const head = Math.ceil(Math.max(LIFT + 2, -keyTop));
  const color = level(levelColors[counts[at].levelId]);

  // the row: every column's foot on one line, low enough for the tallest to be pulled up above it
  const row = rowPlaces(counts.length, room, art.column * k);
  const tallest = Math.max(...art.columns.map((c) => c.base - c.top)) * k * ROW_SCALE;
  const footY = Math.ceil(LIFT * ROW_SCALE + tallest + 4);
  const apart = head + art.height * k;
  const flat = footY + PLATE.below + PLATE.edge + 2;
  const isRow = chosen !== null;

  const [touched, setTouched] = useState<string | null>(null);
  const [visit, setVisit] = useState(0);
  useFocusEffect(useCallback(() => setVisit((v) => v + 1), []));

  const press = (levelId: string) => ({
    onPressIn: () => setTouched(levelId),
    onPressOut: () => setTouched(null),
    onPress: () => {
      feedback.pick();
      onChoose(chosen === levelId ? null : levelId);
    },
  });

  const gone = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - open.get() * 2) }));
  const frame = useAnimatedStyle(() => ({ height: apart + (flat - apart) * open.get() }));
  // the sloping slab fades as it rises with the columns; the flat plate comes in under the row
  const slope = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - open.get() * 1.8), transform: [{ translateY: -open.get() * (apart - flat) * 0.5 }] }));
  const plate = useAnimatedStyle(() => ({ opacity: Math.max(0, open.get() * 1.8 - 0.8) }));
  const words = useAnimatedStyle(() => ({ height: CAPTION_H * (1 - open.get()), opacity: Math.max(0, 1 - open.get() * 2) }));

  return (
    <View>
      <Animated.View accessibilityRole="tablist" style={[{ alignSelf: 'center', width: room }, frame]}>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: head }, slope]}>
          <Art xml={art.slab} width={room} />
        </Animated.View>
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: row.left, width: row.right - row.left, top: footY - PLATE.above }, plate]}>
          <View style={[styles.plateTop, { backgroundColor: t.slab.top }]} />
          <View style={[styles.plateEdge, { backgroundColor: t.slab.left }]} />
        </Animated.View>
        {art.columns.map((c, i) => {
          const id = counts[i].levelId;
          const foot = { x: c.cx * k, y: head + c.base * k };
          return (
            <Placed key={id} open={open} width={room} height={apart} from={foot} to={{ x: row.xs[i], y: footY }}>
              {/* drawn with its column, so it lies over the columns behind */}
              <Socket xml={c.socket} width={room} top={head} shown={chosen === id} />
              <Raised order={i} visit={visit} up={chosen === id} down={touched === id} still={isRow}>
                <View style={{ position: 'absolute', left: 0, top: head }}>
                  <Art xml={c.xml} width={room} />
                </View>
                {/* the key rides its column */}
                {i === at && (
                  <Animated.View style={[styles.keyBox, { left: keyLeft, top: head + keyTop }, gone]}>
                    <View style={[styles.keyLip, { backgroundColor: color.lip }]}>
                      <View style={[styles.key, { backgroundColor: color.main, transform: [{ translateY: touched === id ? 3 : 0 }] }]}>
                        <Text style={styles.keyText} numberOfLines={1} maxFontSizeMultiplier={1}>
                          {id === 'momentum-moments' ? 'Moments' : counts[i].title} ›
                        </Text>
                      </View>
                    </View>
                  </Animated.View>
                )}
              </Raised>
            </Placed>
          );
        })}
        {/* what is touched, where the columns come to stand: in the slope the part of each in front of the others */}
        {art.columns.map((c, i) => {
          const id = counts[i].levelId;
          const last = i === art.columns.length - 1;
          const wide = art.column * k * ROW_SCALE;
          const tall = (c.base - c.top) * k * ROW_SCALE + LIFT;
          const box = isRow
            ? { left: row.xs[i] - Math.max(wide, 46) / 2, width: Math.max(wide, 46), top: footY - tall, height: tall + PLATE.below + PLATE.edge }
            : { left: c.left * k, width: (last ? art.column : art.step) * k, top: head + c.top * k - LIFT, height: (c.bottom - c.top) * k + LIFT };
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: chosen === id }} aria-selected={chosen === id}
              accessibilityLabel={`${counts[i].title}, ${counts[i].done} of ${counts[i].total} lessons done`}
              {...press(id)}
              style={[{ position: 'absolute' }, box]}
            />
          );
        })}
        {!isRow && (
          <Pressable accessible={false} {...press(counts[at].levelId)} hitSlop={6} style={{ position: 'absolute', left: keyLeft, width: KEY.width, top: head + keyTop, height: KEY.height }} />
        )}
      </Animated.View>
      <Animated.View style={[styles.words, words]} aria-hidden={chosen !== null}>
        <Text style={[styles.main, { color: p.ink }]}>{caption.main}</Text>
        <Text style={[styles.sub, { color: p.muted }]}>{caption.parts.join(' · ')}</Text>
      </Animated.View>
      {isRow && <SelectionLink x={row.xs[counts.findIndex(c => c.levelId === chosen)]} width={room}
        color={level(levelColors[chosen!]).text} reduced={reducedPref} />}

    </View>
  );
}

// Join the chosen column to its workbench without fading or remounting the panel.
// The branch slides from the old tap target to the new one; its end stays on the sheet.
function SelectionLink({ x, width, color, reduced }: { x: number; width: number; color: string; reduced: boolean }) {
  const pos = useSharedValue(x);
  useEffect(() => { pos.set(reduced ? x : withTiming(x, {duration:230, easing:Easing.out(Easing.cubic)})); }, [x,pos,reduced]);
  const anchor = (width - Math.min(width - 28, CONTENT_MAX)) / 2 + 19;
  const stem = useAnimatedStyle(() => ({left:pos.get()}));
  const cross = useAnimatedStyle(() => ({left:Math.min(anchor,pos.get()),width:Math.abs(anchor-pos.get())+2}));
  return <View style={[styles.link,{width}]} pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Animated.View style={[styles.stem,stem,{backgroundColor:color}]} />
    <Animated.View style={[styles.cross,cross,{backgroundColor:color}]} />
    <View style={[styles.tail,{left:anchor,backgroundColor:color}]} />
  </View>;
}

type Spot = { x: number; y: number };

/**
 * One column's layer on its way between its place in the slope (`from`, the middle of its foot) and its place in the
 * row (`to`), getting smaller about its own foot as it goes.
 */
function Placed({ open, width, height, from, to, children }: { open: SharedValue<number>; width: number; height: number; from: Spot; to: Spot; children: React.ReactNode }) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const style = useAnimatedStyle(() => {
    const k = open.get();
    return { transform: [{ translateX: dx * k }, { translateY: dy * k }, { scale: 1 - (1 - ROW_SCALE) * k }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width, height, transformOrigin: `${from.x}px ${from.y}px` }, style]}>
      {children}
    </Animated.View>
  );
}

/** The coloured place a chosen column was pulled out of. */
function Socket({ xml, width, top, shown }: { xml: string; width: number; top: number; shown: boolean }) {
  const reduced = useReducedMotionPref();
  const k = useSharedValue(shown ? 1 : 0);
  useEffect(() => {
    k.set(reduced ? (shown ? 1 : 0) : withTiming(shown ? 1 : 0, { duration: 260 }));
  }, [shown, reduced, k]);
  const style = useAnimatedStyle(() => ({ opacity: k.get() }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top }, style]}>
      <Art xml={xml} width={width} />
    </Animated.View>
  );
}

/**
 * A column and what rides on it, moving together: pulled up while chosen, giving under a finger, and hopping once, each
 * a little after the one before, when the tab is opened with nothing chosen. Nothing springs. Reduced motion: no hop,
 * and it moves at once.
 */
function Raised({ order, visit, up, down, still, children }: { order: number; visit: number; up: boolean; down: boolean; still: boolean; children: React.ReactNode }) {
  const reduced = useReducedMotionPref();
  const lift = useSharedValue(up ? -LIFT : 0);
  const give = useSharedValue(0);
  const hop = useSharedValue(0);
  useEffect(() => {
    lift.set(reduced ? (up ? -LIFT : 0) : withTiming(up ? -LIFT : 0, { duration: 380, easing: Easing.out(Easing.cubic) }));
  }, [up, reduced, lift]);
  useEffect(() => {
    give.set(reduced ? 0 : withTiming(down ? GIVE : 0, { duration: 80 }));
  }, [down, give, reduced]);
  useEffect(() => {
    if (reduced || still || visit === 0) { hop.set(0); return; }
    hop.set(
      withDelay(450 + order * 90, withSequence(withTiming(-12, { duration: 220, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: 280, easing: Easing.inOut(Easing.quad) }))),
    );
  }, [visit, reduced, still, hop, order]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: lift.get() + give.get() + hop.get() }] }));
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  link: {position:'absolute', bottom:-22, height:23, alignSelf:'center'},
  stem: {position:'absolute',top:0,height:8,width:2,borderRadius:2},
  cross: {position:'absolute',top:6,height:2,borderRadius:2},
  tail: {position:'absolute',top:6,bottom:0,width:2,borderRadius:2},
  keyBox: { position: 'absolute', width: KEY.width, height: KEY.height },
  keyLip: { height: KEY.height, borderRadius: 14 },
  key: { height: KEY.height - 4, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  keyText: { fontFamily: font.display, fontSize: 17, lineHeight: 21, color: '#FFFFFF' },
  words: { overflow: 'hidden', paddingTop: 8 },
  plateTop: { height: PLATE.above + PLATE.below, borderTopLeftRadius: 10, borderTopRightRadius: 10 },
  plateEdge: { height: PLATE.edge, borderBottomLeftRadius: 10, borderBottomRightRadius: 10 },
  main: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  sub: { fontFamily: font.body, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 2 },
});
