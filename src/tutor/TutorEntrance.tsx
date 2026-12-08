import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Art } from '@/ui/Art';
import { uiIcon } from '@/art/uiIcons';
import { font } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';
import { AFTERIMAGE_MS, Afterimage } from './Afterimage';

export const optics = {
  ink: '#18162A', panel: '#292540', white: '#F6F1FF',
  sub: '#C8BEDD', outline: '#6E628B', acid: '#D5F765', pressed: '#E8FFA0',
};
const fadeAt = AFTERIMAGE_MS + 85;
const introEnd = fadeAt + 265;
// Session-only presentation state; there is no persisted learner data.
let autoPlayed = false;

export function TutorEntrance({ onStart }: { onStart: (target: 'braking' | 'homework') => void }) {
  const reduced = useReducedMotionPref();
  const dimensions = useWindowDimensions();
  const [hydrated, setHydrated] = useState(Platform.OS !== 'web');
  useEffect(() => setHydrated(true), []);
  const {width,height,fontScale} = hydrated ? dimensions : {width:390,height:844,fontScale:1};
  const [opening, setOpening] = useState(false);
  const startedByReplay = useRef(false);
  const replay = useRef<ComponentRef<typeof View>>(null);
  const skip = useRef<ComponentRef<typeof View>>(null);
  const content = useRef<ComponentRef<typeof View>>(null);
  const cover = useSharedValue(1);
  const fade = useAnimatedStyle(() => ({opacity: cover.get()}));
  const short = height < 630;
  const wide = width >= 760;
  const scalable = fontScale > 1.15 || height < 470 || width < 310;
  const titleSize = wide ? 76 : short ? 48 : 62;
  const sceneHeight = wide ? 350 : short ? 162 : 240;

  useFocusEffect(useCallback(() => {
    if (hydrated && !autoPlayed) {
      autoPlayed = true;
      if (!reduced) setOpening(true);
    }
    return () => { setOpening(false); startedByReplay.current = false; };
  }, [hydrated, reduced]));

  const showing = opening && !reduced;
  const dismiss = useCallback(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined' && document.activeElement === skip.current) {
      requestAnimationFrame(() => replay.current?.focus());
    }
    setOpening(false);
  }, []);

  useEffect(() => {
    if (!showing) return;
    cover.set(1);
    const fadeTimer = setTimeout(() => cover.set(withTiming(0, {duration: introEnd - fadeAt, easing: Easing.out(Easing.cubic)})), fadeAt);
    const endTimer = setTimeout(dismiss, introEnd);
    if (Platform.OS === 'web' && startedByReplay.current) skip.current?.focus();
    startedByReplay.current = false;
    const underlying = content.current;
    if (Platform.OS === 'web' && underlying instanceof HTMLElement) underlying.inert = true;
    return () => {
      clearTimeout(fadeTimer); clearTimeout(endTimer);
      if (Platform.OS === 'web' && underlying instanceof HTMLElement) underlying.inert = false;
    };
  }, [cover, dismiss, showing]);

  const body = <View style={[s.layout, short && s.tight]}>
    <View style={s.top}>
      <Text style={s.brand}>Tutor</Text>
      {!(hydrated && reduced) && <Pressable ref={replay} accessibilityRole="button" accessibilityLabel="Replay intro"
        onPress={() => { cover.set(1); startedByReplay.current = true; setOpening(true); }}
        style={({pressed})=>[s.smallAction, pressed && s.smallPressed]}>
        <Art width={19} xml={uiIcon('replay')} color={optics.white}/>
        <Text style={s.smallLabel}>Replay intro</Text>
      </Pressable>}
    </View>
    <View style={[s.main, wide && s.mainWide]}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
        style={[s.lens, {height: sceneHeight}, wide && s.lensWide]}>
        <Afterimage opening={false} reduced={reduced}/>
      </View>
      <View style={[s.words, wide && s.wordsWide]}>
        <Text accessibilityRole="header" style={[s.title, {fontSize:titleSize,lineHeight:titleSize * 1.02}]}>
          Get unstuck<Text style={s.dot}>.</Text>
        </Text>
        <Text style={s.desc}>Find the next step in a Motion problem.</Text>
      </View>
    </View>
    <View style={s.dock}>
      <Pressable accessibilityRole="button" accessibilityLabel="Try the braking example" onPress={() => onStart('braking')}
        style={({pressed})=>[s.primary, pressed && s.primaryPressed]}>
        <Text style={s.primaryLabel}>Try the braking example</Text>
        <Art width={22} xml={uiIcon('forward')} color={optics.ink}/>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Use my own question" onPress={() => onStart('homework')}
        style={({pressed})=>[s.secondary, pressed && s.smallPressed]}>
        <Text style={s.secondaryLabel}>Use my own question</Text>
      </Pressable>
      <Text style={s.caption}>Scripted preview. No AI or uploads.</Text>
    </View>
  </View>;
  return <View style={s.root} testID="tutor-afterimage">
    <View ref={content} style={s.content} pointerEvents={showing ? 'none' : 'auto'}
      accessibilityElementsHidden={showing} importantForAccessibility={showing ? 'no-hide-descendants' : 'auto'}
      aria-hidden={showing || undefined}>
      {scalable ? <ScrollView contentContainerStyle={s.scrollInner}>{body}</ScrollView> : body}
    </View>
    {showing && <Animated.View testID="tutor-intro" style={[s.cover, fade]}>
      <View pointerEvents="none" style={s.introBody} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        <View style={s.shutter}><Afterimage opening reduced={false}/></View>
        <Text style={s.titleSplash}>Tutor<Text style={s.dot}>.</Text></Text>
      </View>
      <Pressable ref={skip} accessibilityRole="button" accessibilityLabel="Skip intro"
        onPress={dismiss} style={({pressed})=>[s.smallAction,s.skip,pressed && s.smallPressed]}>
        <Text style={s.smallLabel}>Skip intro</Text>
        <Art width={18} xml={uiIcon('forward')} color={optics.white}/>
      </Pressable>
    </Animated.View>}
  </View>;
}

const s = StyleSheet.create({
  root:{flex:1,minHeight:0,backgroundColor:optics.ink,overflow:'hidden'},
  content:{flex:1,minHeight:0},
  scrollInner:{flexGrow:1},
  layout:{flex:1,width:'100%',maxWidth:1000,alignSelf:'center',paddingHorizontal:22,paddingTop:6,paddingBottom:16},
  tight:{paddingHorizontal:18,paddingTop:1,paddingBottom:6},
  top:{minHeight:46,flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderBottomWidth:StyleSheet.hairlineWidth,borderColor:optics.outline},
  brand:{fontFamily:font.display,fontSize:23,letterSpacing:-.65,color:optics.white,paddingVertical:6},
  smallAction:{minHeight:44,minWidth:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,paddingHorizontal:8,borderRadius:8},
  smallPressed:{backgroundColor:optics.panel},
  smallLabel:{fontFamily:font.bodySemi,color:optics.white,fontSize:14,lineHeight:19},
  main:{flexGrow:1,flexShrink:0,justifyContent:'center'},
  mainWide:{flexDirection:'row-reverse',alignItems:'center',justifyContent:'space-between',gap:20},
  lens:{width:'100%',position:'relative'},
  lensWide:{width:'59%'},
  words:{paddingBottom:12,gap:9},
  wordsWide:{flex:1},
  title:{fontFamily:font.display,letterSpacing:-1.9,color:optics.white},
  dot:{color:optics.acid},
  desc:{fontFamily:font.body,color:optics.sub,fontSize:17,lineHeight:22},
  dock:{width:'100%',maxWidth:460,gap:3,alignSelf:'flex-start'},
  primary:{backgroundColor:optics.acid,minHeight:51,borderRadius:11,paddingVertical:7,paddingHorizontal:15,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8},
  primaryPressed:{backgroundColor:optics.pressed},
  primaryLabel:{flexShrink:1,fontFamily:font.display,fontSize:17,lineHeight:22,color:optics.ink},
  secondary:{minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:8,paddingVertical:6,borderRadius:8},
  secondaryLabel:{fontFamily:font.bodySemi,fontSize:17,lineHeight:22,textAlign:'center',color:optics.white},
  caption:{fontFamily:font.body,fontSize:14,lineHeight:19,textAlign:'center',color:optics.sub},
  cover:{...StyleSheet.absoluteFill,backgroundColor:optics.ink},
  introBody:{flex:1,alignItems:'center',justifyContent:'center'},
  shutter:{width:'100%',maxWidth:840,height:'57%',maxHeight:480},
  titleSplash:{fontFamily:font.display,fontSize:58,lineHeight:68,color:optics.white,letterSpacing:-1.8},
  skip:{position:'absolute',right:14,top:4},
});
