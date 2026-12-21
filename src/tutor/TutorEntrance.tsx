import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from 'expo-router';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';
import { useTheme } from '@/theme/ThemeContext';
import { MainButton } from '@/ui/parts';
import { CONTENT_MAX, Frame } from '@/lesson/Frame';
import { tutorVisits } from '@/session/storage';
import { AFTERIMAGE_MS, Afterimage } from './Afterimage';
import { TutorHeader } from './TutorHeader';
import type { TutorVisit } from './visit';

const revealAt = AFTERIMAGE_MS - 195;
const introEnd = revealAt + 505;
type Props = { onStart: (target: 'braking' | 'homework' | 'clinic') => void; onBack: () => void };

export function TutorEntrance({ onStart, onBack }: Props) {
  const reduced = useReducedMotionPref();
  const focused = useIsFocused();
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const room = height-safe.top-safe.bottom;
  const wide = width >= 720 && fontScale <= 1.15 && room >= 490;
  const short = room < 650;
  const [visit, setVisit] = useState<TutorVisit>();
  const [copyHeight, setCopyHeight] = useState(0);
  const [opening, setOpening] = useState(false);
  const primary = useRef<ComponentRef<typeof Pressable>>(null);
  const skip = useRef<ComponentRef<typeof Pressable>>(null);
  const focusPrimary = useRef(false);
  const copy = useSharedValue(0);
  const showing = opening && !reduced && focused;
  const fade = useAnimatedStyle(() => ({opacity: showing ? copy.get() : 1}));

  useEffect(() => {
    if (!focused || visit) return;
    let active = true;
    tutorVisits.load().then(saved => {
      if (!active) return;
      setVisit(saved);
      setOpening(!saved.introSeen && !reduced);
      if (!saved.introSeen) void tutorVisits.remember('intro');
    });
    return () => { active = false; };
  },[focused, reduced, visit]);

  const dismiss = useCallback((skipped = false) => {
    focusPrimary.current = skipped || (Platform.OS === 'web' && document.activeElement === skip.current);
    setOpening(false);
  }, []);

  useEffect(() => {
    if (!showing) {
      setOpening(false);
      if (!focusPrimary.current || !focused) return;
      const frame = requestAnimationFrame(() => {
        focusPrimary.current = false;
        const el = primary.current;
        if (!el) return;
        if (Platform.OS === 'web') el.focus();
        else AccessibilityInfo.sendAccessibilityEvent(el, 'focus');
      });
      return () => cancelAnimationFrame(frame);
    }
    const fadeTimer = setTimeout(() => copy.set(withTiming(1, { duration: introEnd-revealAt, easing:Easing.out(Easing.cubic) })), revealAt);
    const endTimer = setTimeout(() => dismiss(), introEnd);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(endTimer);
      cancelAnimation(copy);
    };
  }, [copy, dismiss, focused, showing]);

  if (!visit) return <TutorHeader back={onBack} />;
  const titleSize = wide ? 44 : short ? 30 : 36;
  const startBraking = () => {
    void tutorVisits.remember('example');
    onStart('braking');
  };
  const action = (label:string, perform:()=>void, subtle=false) =>
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={showing} onPress={perform}
      style={({pressed})=>[s.secondary, pressed && {backgroundColor:p.selectBg}]}>
      <Text style={[s.secondaryLabel,{color:subtle?p.muted:p.forceText}]}>{label}</Text>
    </Pressable>;
  const hidden = {
    accessibilityElementsHidden:showing, importantForAccessibility:showing ? 'no-hide-descendants' as const : 'auto' as const,
    'aria-hidden':showing || undefined, pointerEvents:showing ? 'none' as const : 'auto' as const,
  };
  const heading = <Text accessibilityRole="header" style={[s.title,{color:p.ink,fontSize:titleSize,lineHeight:titleSize*1.1}]}>
    Check your reasoning
  </Text>;
  const purpose = <Text testID="tutor-purpose" style={[s.desc,{color:p.muted}]}>
    Find the first wrong step.
  </Text>;
  const actions = <View style={s.dock} {...hidden}>
    <MainButton label="Try Step Clinic" buttonRef={primary}
      onPress={()=>onStart('clinic')} disabled={showing} keepToneWhenDisabled/>
    {action('Braking example',startBraking)}
    {action('Self-check a question',()=>onStart('homework'))}
    {!visit.introSeen && action('Not now',onBack,true)}
  </View>;
  const lens = <Afterimage opening={showing} reduced={reduced}/>;
  const skipControl = showing && <View testID="tutor-intro">
    <Pressable ref={skip} accessibilityRole="button" accessibilityLabel="Skip intro" onPress={() => dismiss(true)}
      style={({pressed})=>[s.skip,pressed && {backgroundColor:p.selectBg}]}>
      <Text style={[s.skipLabel,{color:p.muted}]}>Skip intro</Text>
    </Pressable>
  </View>;
  // Let the lens give up space before text or actions. For accessibility
  // sizes the same measured pager as lessons keeps the last action reachable.
  const paginate = room < 420 || copyHeight + 114 > room;
  return <View style={s.root} testID="tutor-afterimage">
    <TutorHeader back={onBack} right={skipControl} wide={wide}/>
    {paginate ? <View style={s.root} {...hidden}>
      <Frame center stillContent footer={<Animated.View style={fade}>{actions}</Animated.View>}>
        <View style={{height:96}}>{lens}</View>
        <Animated.View style={fade}>{heading}</Animated.View>
        <Animated.View style={fade}>{purpose}</Animated.View>
      </Frame>
    </View> : <View style={[s.main,wide && s.wide, short && s.tight]}>
      <View style={[s.lens,{height:wide ? 330 : short ? 116 : 240},wide && s.lensWide]}>{lens}</View>
      <Animated.View {...hidden} onLayout={e=>setCopyHeight(e.nativeEvent.layout.height)}
        style={[s.words,wide && s.wordsWide,fade]}>
        {heading}{purpose}{actions}
      </Animated.View>
    </View>}
  </View>;
}

const s = StyleSheet.create({
  root:{flex:1,minHeight:0},
  main:{flex:1,width:'100%',maxWidth:CONTENT_MAX,alignSelf:'center',paddingHorizontal:20,paddingVertical:16,justifyContent:'center',gap:20},
  tight:{gap:12,paddingVertical:8},
  wide:{maxWidth:1056,paddingHorizontal:32,flexDirection:'row-reverse',alignItems:'center',justifyContent:'space-between',gap:24},
  lens:{width:'100%',flexShrink:1},
  lensWide:{width:'52%'},
  words:{gap:8},
  wordsWide:{flex:1},
  title:{fontFamily:font.display,letterSpacing:-.9},
  desc:{fontFamily:font.body,fontSize:18,lineHeight:25},
  dock:{width:'100%',gap:2,marginTop:12},
  secondary:{minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:8,paddingVertical:5,borderRadius:10},
  secondaryLabel:{fontFamily:font.bodySemi,fontSize:17,lineHeight:22,textAlign:'center'},
  skip:{minHeight:44,minWidth:44,alignItems:'center',justifyContent:'center',paddingHorizontal:12,borderRadius:12},
  skipLabel:{fontFamily:font.bodySemi,fontSize:16,lineHeight:22},
});
