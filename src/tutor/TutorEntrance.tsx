import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Art } from '@/ui/Art';
import { uiIcon } from '@/art/uiIcons';
import { font } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';
import { useTheme } from '@/theme/ThemeContext';
import { MainButton } from '@/ui/parts';
import { CONTENT_MAX } from '@/lesson/Frame';
import { AFTERIMAGE_MS, Afterimage } from './Afterimage';

// Reveal the copy during the last part of the iris motion; the scene itself
// never crossfades, moves to a card, or gets recreated at the handoff.
const revealAt = AFTERIMAGE_MS - 195;
const introEnd = revealAt + 505;
// Session-only presentation state; there is no persisted learner data.
let autoPlayed = false;

export function TutorEntrance({ onStart }: { onStart: (target: 'braking' | 'homework') => void }) {
  const reduced = useReducedMotionPref();
  const { palette: p, dark } = useTheme();
  const dimensions = useWindowDimensions();
  const [hydrated, setHydrated] = useState(Platform.OS !== 'web');
  useEffect(() => setHydrated(true), []);
  const {width,height,fontScale} = hydrated ? dimensions : {width:390,height:844,fontScale:1};
  const [opening, setOpening] = useState(false);
  const startedByReplay = useRef(false);
  const replay = useRef<ComponentRef<typeof View>>(null);
  const skip = useRef<ComponentRef<typeof View>>(null);
  const content = useRef<ComponentRef<typeof View>>(null);
  const copy = useSharedValue(1);
  const short = height < 630;
  const wide = width >= 680 && fontScale <= 1.15;
  const scalable = fontScale > 1.15 || height < 470 || width < 310;
  const titleSize = wide ? (width >= 1024 && !short ? 68 : 54) : short ? 42 : 52;
  const sceneHeight = wide ? (short ? 210 : 330) : short ? 164 : 222;

  useFocusEffect(useCallback(() => {
    if (hydrated && !autoPlayed) {
      autoPlayed = true;
      if (!reduced) setOpening(true);
    }
    return () => { setOpening(false); startedByReplay.current = false; };
  }, [hydrated, reduced]));

  const showing = opening && !reduced;
  const fade = useAnimatedStyle(() => ({opacity: showing ? copy.get() : 1}));
  const dismiss = useCallback(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined' && document.activeElement === skip.current) {
      requestAnimationFrame(() => replay.current?.focus());
    }
    setOpening(false);
  }, []);

  useEffect(() => {
    if (!showing) return;
    copy.set(0);
    const fadeTimer = setTimeout(() => copy.set(withTiming(1, {duration: introEnd - revealAt, easing: Easing.out(Easing.cubic)})), revealAt);
    const endTimer = setTimeout(dismiss, introEnd);
    if (Platform.OS === 'web' && startedByReplay.current) skip.current?.focus();
    startedByReplay.current = false;
    const underlying = content.current;
    if (Platform.OS === 'web' && underlying instanceof HTMLElement) underlying.inert = true;
    return () => {
      clearTimeout(fadeTimer); clearTimeout(endTimer);
      if (Platform.OS === 'web' && underlying instanceof HTMLElement) underlying.inert = false;
    };
  }, [copy, dismiss, showing]);

  const body = <View style={[s.layout, short && s.tight, wide && s.wide]}>
    <Animated.View style={[s.top, fade]}>
      <Text accessibilityRole="header" style={[s.brand, {color:p.ink}]}>Tutor</Text>
      {!(hydrated && reduced) && <Pressable ref={replay} accessibilityRole="button" accessibilityLabel="Replay intro"
        onPress={() => { copy.set(0); startedByReplay.current = true; setOpening(true); }}
        style={({pressed})=>[s.smallAction, pressed && {backgroundColor:p.selectBg}]}>
        <Art width={19} xml={uiIcon('replay')} color={p.muted}/>
        <Text style={[s.smallLabel,{color:p.muted}]}>Replay intro</Text>
      </Pressable>}
    </Animated.View>
    <View style={[s.main, wide && s.mainWide]}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
        style={[s.lens, {height: sceneHeight}, wide && s.lensWide]}>
        <Afterimage opening={showing} reduced={reduced} dark={dark}/>
      </View>
      <Animated.View style={[s.words, wide && s.wordsWide, fade]}>
        <Text accessibilityRole="header" style={[s.title, {fontSize:titleSize,lineHeight:titleSize * 1.06,color:p.ink}]}>
          Get unstuck<Text style={{color:p.forceText}}>.</Text>
        </Text>
        <Text style={[s.desc,{color:p.muted}]}>Find the next step in a Motion problem.</Text>
        <View style={[s.dock, short && s.dockCompact]}>
          <MainButton label="Try the braking example" onPress={() => onStart('braking')} />
          <Pressable accessibilityRole="button" accessibilityLabel="Use my own question" onPress={() => onStart('homework')}
            style={({pressed})=>[s.secondary, pressed && {backgroundColor:p.selectBg}]}>
            <Text style={[s.secondaryLabel,{color:p.forceText}]}>Use my own question</Text>
          </Pressable>
          <Text style={[s.caption,{color:p.muted}]}>Scripted preview. No AI or uploads.</Text>
        </View>
      </Animated.View>
    </View>
  </View>;
  return <View style={[s.root,{backgroundColor:p.page}]} testID="tutor-afterimage">
    <View ref={content} style={s.content} pointerEvents={showing ? 'none' : 'auto'}
      accessibilityElementsHidden={showing} importantForAccessibility={showing ? 'no-hide-descendants' : 'auto'}
      aria-hidden={showing || undefined}>
      {scalable ? <ScrollView contentContainerStyle={s.scrollInner}>{body}</ScrollView> : body}
    </View>
    {showing && <View testID="tutor-intro" style={s.overlay} pointerEvents="box-none">
      <View style={[s.introControls, wide && s.wide]} pointerEvents="box-none">
        <Pressable ref={skip} accessibilityRole="button" accessibilityLabel="Skip intro"
          onPress={dismiss} style={({pressed})=>[s.smallAction,pressed && {backgroundColor:p.selectBg}]}>
          <Text style={[s.smallLabel,{color:p.muted}]}>Skip intro</Text>
          <Art width={18} xml={uiIcon('forward')} color={p.muted}/>
        </Pressable>
      </View>
    </View>}
  </View>;
}

const s = StyleSheet.create({
  root:{flex:1,minHeight:0,overflow:'hidden'},
  content:{flex:1,minHeight:0},
  scrollInner:{flexGrow:1},
  layout:{flex:1,width:'100%',maxWidth:CONTENT_MAX,alignSelf:'center',paddingHorizontal:20,paddingTop:8,paddingBottom:16},
  tight:{paddingTop:4,paddingBottom:6},
  wide:{maxWidth:1056,paddingHorizontal:32},
  top:{minHeight:46,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},
  brand:{fontFamily:font.display,fontSize:30,lineHeight:36,letterSpacing:-.65},
  smallAction:{minHeight:44,minWidth:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,paddingHorizontal:8,borderRadius:8},
  smallLabel:{fontFamily:font.bodySemi,fontSize:14,lineHeight:19},
  main:{flexGrow:1,flexShrink:0,justifyContent:'center',gap:16,paddingVertical:8},
  mainWide:{flexDirection:'row-reverse',alignItems:'center',justifyContent:'space-between',gap:24},
  lens:{width:'100%',position:'relative'},
  lensWide:{width:'55%'},
  words:{gap:6},
  wordsWide:{flex:1},
  title:{fontFamily:font.display,letterSpacing:-1.35},
  desc:{fontFamily:font.body,fontSize:17,lineHeight:22},
  dock:{width:'100%',maxWidth:460,gap:3,marginTop:16},
  dockCompact:{marginTop:10},
  secondary:{minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:8,paddingVertical:6,borderRadius:8},
  secondaryLabel:{fontFamily:font.bodySemi,fontSize:17,lineHeight:22,textAlign:'center'},
  caption:{fontFamily:font.body,fontSize:14,lineHeight:19,textAlign:'center'},
  overlay:{...StyleSheet.absoluteFill},
  introControls:{width:'100%',maxWidth:CONTENT_MAX,alignSelf:'center',alignItems:'flex-end',paddingTop:8,paddingHorizontal:20},
});
