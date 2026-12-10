import { useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { turnChallenge as log } from '@/physics/displacement';
import { buoyTrial } from '@/physics/turning-buoy';
import { checkMeasurement } from '@/session/measurement';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

type Run = ReturnType<typeof buoyTrial>;
const number = (v: number) => Number(v.toPrecision(10)).toString();
// Keep the SVG's two leg labels legible at phone width, with honest rounding.
const mapNumber = (v: number) => {
  const concise = Number(v.toPrecision(5));
  return (concise === v ? '' : '≈') + concise.toString();
};
const position = (v: number) => v === 0 ? 'at the dock' : number(Math.abs(v)) + ' m ' + (v > 0 ? 'east' : 'west');

// Two lanes distinguish the outbound and returning wakes, not two different routes.
function ReturnTrace({ run }: { run: Run }) {
  const { palette: p, dark } = useTheme();
  const wake = motionTrace[dark ? 'dark' : 'light'];
  const label = 'From the dock: ' + number(run.out) + ' m east' +
    (run.back > 0 ? ', then ' + number(run.back) + ' m west.' : '; no return leg was travelled.') +
    ' The boat ends ' + position(run.end) + '. The recorded finish is ' + log.finish + ' m east.';
  // Keep the normal eastward extent fixed; make room only for a trip ending west of the dock.
  const westEdge = Math.min(-2, run.end - 1);
  const x = (east: number) => 30 + 266 * (east - westEdge) / (log.distance - westEdge);
  const boatY = run.stage === 'returned' ? 77 : 48;
  return <View style={[styles.chart, { backgroundColor: p.paper }]} accessible accessibilityRole="image" accessibilityLabel={label}>
    <Svg viewBox="0 0 320 117" width="100%" height="100%" aria-hidden>
      <Line x1={x(0)} x2={x(0)} y1={28} y2={83} stroke={p.muted} strokeDasharray="2 3" />
      <Line x1={x(log.finish)} x2={x(log.finish)} y1={33} y2={91} stroke={p.ink} strokeDasharray="4 3" />
      <SvgText x={Math.max(4, x(0)-63)} y={24} textAnchor="start" fill={p.muted} fontFamily={font.bodySemi} fontSize={16}>Dock · 0 m</SvgText>
      <SvgText x={x(log.finish)} y={24} textAnchor="start" fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>Log · +6 m</SvgText>
      <Path d={'M'+x(0)+' 48H'+x(run.out)} fill="none" stroke={wake.blue.edge} strokeWidth={4} strokeLinecap="round" />
      {run.stage !== 'outbound' && <G>
        {run.back > 0 && <Line x1={x(run.out)} x2={x(run.out)} y1={47} y2={77} stroke={p.muted} strokeDasharray="2 4"/>}
        <Path d={'M'+x(run.out)+' 35l-4 9h8z'} fill={p.ink}/>
      </G>}
      {run.back > 0 && <Path d={'M'+x(run.out)+' 77H'+x(run.end)} stroke={wake.teal.edge} strokeWidth={4} fill="none" strokeLinecap="round"/>}
      <Circle cx={x(0)} cy={48} r={4.5} fill={p.paper} stroke={wake.blue.edge} strokeWidth={2}/>
      <G testID="buoy-log-boat" transform={'translate('+x(run.end)+' '+boatY+')'}>
        <Path d="M-9 -5H9L5 1h-10z" fill={p.ink}/>
        <Path d={run.back>0?'M-6 -7h8v-6h-4z':'M6 -7h-8v-6h4z'} fill={p.ink}/>
      </G>
      <SvgText testID="buoy-distance-caption" x={160} y={105} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>
        {mapNumber(run.out)+' m east'+(run.back>0?'   →   '+mapNumber(run.back)+' m west':'   ·   no return yet')}
      </SvgText>
    </Svg>
  </View>;
}

function readTurn(entry: string): { value: number } | { error: string } {
  const raw = entry.trim().replace(/−/g, '-').replace(',', '.');
  const match = raw.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*(.*)$/i);
  if (!match || !Number.isFinite(Number(match[1]))) return { error: 'Enter the distance from the dock as a number.' };
  const value = Number(match[1]);
  if (match[2] && !checkMeasurement(raw, { value, unit: 'm', tolerance: 0 })) return { error: 'Use metres (m), or enter just the number.' };
  if (value <= 0) return { error: 'The boat first travels east. Place the buoy east of the dock.' };
  return { value };
}

function cue(run: Run) {
  if (run.match) return 'Both records agree: the trip length and the final position.';
  if (run.stage === 'outbound') return 'The log ends before the boat reaches your buoy. Where could it turn and still have distance left to come back?';
  if (run.stage === 'at-buoy') return 'All 14 m are spent reaching the buoy. The log needs a return leg too.';
  if (run.end === 0) return 'Equal legs bring the boat back to the dock. The log puts its finish east of the dock.';
  return run.end < log.finish
    ? 'Your boat returns too far west. What would happen if it turned a little later?'
    : 'Your boat finishes too far east. What would happen if it turned a little sooner?';
}

/** Optional reconstruction; nothing here writes a mark or a practice result. */
export function TurningBuoyChallenge({ screen, onNext }: { screen: ChallengeScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const [entry, setEntry] = useState('');
  const [hint, setHint] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState('');
  const [run, setRun] = useState<Run>();
  function check() {
    Keyboard.dismiss();
    const candidate = readTurn(entry);
    if ('error' in candidate) { setInvalid(true); setError(candidate.error); return; }
    const result = buoyTrial(candidate.value);
    if (result.match) feedback.right(); else feedback.wrong();
    setInvalid(false); setError(''); setRun(result);
  }
  if (run) return <Frame key="observed" footer={null} answerFooter={<VerdictFooter stage="settled" previewWhy={false}
    verdict={{ tone: run.match ? 'ok' : 'bad', title: run.match ? 'Correct' : 'Not quite', text: cue(run), why: screen.solution }}
    button={{ label: run.match ? 'Continue' : 'Try again', onPress: run.match ? onNext : () => setRun(undefined) }}/>}>
    <Body style={styles.center}>{'Buoy: '+number(run.turn)+' m east of the dock'}</Body>
    <ReturnTrace run={run}/>
    <Text style={[styles.result,{color:p.ink}]} accessibilityLiveRegion="polite">
      {'After '+log.distance+' m: '+position(run.end)}
    </Text>
  </Frame>;

  return <Frame key={invalid ? 'correct-input' : 'predict'} footer={<MainButton label="Check answer" disabled={!entry.trim()} onPress={check}/>}>
    {!invalid && <View style={styles.group}><Title>Place the turning buoy</Title><Body>{screen.prompt}</Body></View>}
    <View style={styles.group}>
      {Boolean(error) && <Body accessibilityLiveRegion="polite">{error}</Body>}
      <View style={[styles.input, { borderColor:p.lineStrong, backgroundColor:p.paper }]}>
        <TextInput value={entry} onChangeText={value=>{setEntry(value);setError('');}} onSubmitEditing={()=>{if(entry.trim()) check();}}
          inputMode="decimal" returnKeyType="done" accessibilityLabel="Distance from the dock at the turn" placeholder="Enter distance"
          placeholderTextColor={p.muted} style={[styles.field,{color:p.ink}]}/>
        <Text aria-hidden style={[styles.unit,{color:p.ink,opacity:/[^\.\d\s+−,e-]/i.test(entry)?0:1}]}>m</Text>
      </View>
    </View>
    {!invalid && hint && <Body accessibilityLiveRegion="polite">{screen.hint}</Body>}
    <View style={styles.actions}>
      {invalid && <ToolButton label="Back to question" onPress={()=>{setInvalid(false); setError('');}}/>}
      {!invalid && !hint && <ToolButton label="One hint" onPress={()=>setHint(true)}/>}
      <ToolButton label="Skip challenge" onPress={onNext}/>
    </View>
  </Frame>;
}
const styles = StyleSheet.create({
  chart:{height:120,borderRadius:radius.m}, group:{gap:8}, center:{textAlign:'center'},
  result:{fontFamily:font.displaySemi,fontSize:21,lineHeight:28,textAlign:'center'},
  input:{flexDirection:'row',alignItems:'center',borderWidth:1.5,borderRadius:12,paddingRight:14},
  field:{flex:1,minWidth:0,minHeight:55,padding:12,fontFamily:font.body,fontSize:18},
  unit:{fontFamily:font.bodySemi,fontSize:18}, actions:{flexDirection:'row',flexWrap:'wrap',gap:8},
});
