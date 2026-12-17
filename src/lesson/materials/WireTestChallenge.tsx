import type { ResultStatus } from '@/ui/verdict-copy';
import { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { ChallengeScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { checkWire, wireFields, wireLoads, type WireField, type WireStage } from '@/physics/wire-test';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { LessonRadio } from '@/ui/LessonRadio';
import { MainButton, Mark } from '@/ui/parts';
import { Frame } from '../Frame';
import { MathDisplay } from '../MathDisplay';
import { Body, Instruction, Prompt } from '../text';
import {
  isReturn, isStrip, parseWireDraft, wireControls, wireFeedback, wireTrace, writeWireDraft,
  type WireAction, type WireDraft,
} from './wire-draft';
import { dimensions, wireQuestion, wireReadings, wireReview, wireWhy } from './wire-teaching';
import { WireTraceFigure } from './WireTraceFigure';

type Controls = { d: WireDraft; send: (action: WireAction) => void; finish: () => void };
const bindUnits = (s: string) => keepUnits(s).replace(/(\d) (mJ|GPa)/g, '$1\u00a0$2');

function Link({ label, press }: { label: string; press: () => void }) {
  const { palette: p } = useTheme();
  return <Pressable onPress={press} accessibilityRole="button"
    style={({ pressed }) => [s.link, { opacity: pressed ? .7 : 1 }]}>
    <Text style={[s.linkText, { color: p.forceText }]}>{label}</Text>
  </Pressable>;
}

function Actions({ label, press, finish, disabled, resultStatus }: {
  resultStatus?: ResultStatus;
  label: string; press: () => void; finish?: () => void; disabled?: boolean;
}) {
  return <View style={s.actions}>
    {finish && <Link label="Finish lesson" press={finish} />}
    <View style={s.primary}><MainButton resultStatus={resultStatus} label={label} onPress={press} disabled={disabled} /></View>
  </View>;
}

function Trace({ d, send }: Controls) {
  const { palette: p } = useTheme();
  const data = wireTrace(d);
  const strip = isStrip(d.stage);
  const min = strip ? 1 : 0;
  const max = (data.unloading ?? data.loading).length - 1;
  function step(delta: number) {
    const index = d.index + delta;
    const disabled = index < min || index > max;
    const label = (delta > 0 ? 'Next' : 'Previous') + (strip ? ' strip' : ' reading');
    return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
      disabled={disabled} onPress={() => send({index})}
      style={({pressed}) => [s.step, { backgroundColor: pressed ? p.selectBg : p.paper }]}>
      <Text style={[s.arrow, { color: disabled ? p.faint : p.forceText }]}>{delta > 0 ? '›' : '‹'}</Text>
    </Pressable>;
  }
  return <View style={s.instrument}>
    <WireTraceFigure key={d.id} {...data} />
    <View style={s.navigation}>
      {step(-1)}
      <Text style={[s.caption, { color:p.ink, flexShrink:1 }]} accessibilityLiveRegion="polite">
        {strip ? `Strip ${d.index} of ${max}` : `Reading ${d.index + 1} of ${max + 1}`}
      </Text>
      {step(1)}
    </View>
  </View>;
}

function RecordPage({ d, send, finish, screen }: Controls & { screen: ChallengeScreen }) {
  const { palette: p } = useTheme();
  const reference = wireLoads[d.id].points[0][0].toFixed(2);
  const footer = <Actions label={d.panel === 'why' ? 'Back to answer' : 'Back to test'}
    press={() => send('close')} finish={finish} />;
  if (d.panel === 'setup') return <Frame footer={footer}>
    <Prompt>{screen.prompt}</Prompt>
    <Body>{bindUnits(`Wire ${d.id} starts straight and unstretched. Its original length and cross-section are ${dimensions(d)}.`)}</Body>
    <Body>{bindUnits(`A dial follows a mark on the wire. The other end stays fixed. The starting reading is ${reference} mm, not zero.`)}</Body>
    <Body>Pull slowly to the right. Wait for each reading to settle. Use the displayed values and straight joins.</Body>
    <Body>The scale stays fixed. Ignore clamp slip, flex in the machine, temperature changes and delayed recovery.</Body>
  </Frame>;
  if (d.panel === 'why') return <Frame footer={footer}>
    <Prompt>{whyTitle[d.stage]}</Prompt>
    {wireWhy(d).map((line, i) => typeof line === 'string'
      ? <Body key={i}>{bindUnits(line)}</Body>
      : <MathDisplay key={i} compact {...line} />)}
  </Frame>;
  const points = wireReadings(d);
  return <Frame footer={footer}>
    <Prompt>{`Wire ${d.id} · ${isReturn(d.stage) ? 'Return' : 'Loading'}`}</Prompt>
    <Body style={s.prose}>{bindUnits(isReturn(d.stage) ? `Initial zero-load reading: ${reference} mm.` : dimensions(d))}</Body>
    <View style={[s.row, s.table]}>
      {['No.', 'Dial / mm', 'Force / N'].map(t => <Text key={t} style={[s.caption, s.cell, { color:p.muted }]}>{t}</Text>)}
    </View>
    {points.map(([mm, n], i) => <View key={i} accessible
      accessibilityLabel={`Reading ${i+1}. Dial ${mm.toFixed(2)} millimetres. Force ${n} newtons.`}
      style={[s.row, s.table, { borderTopColor: p.line, borderTopWidth: 1 }]}>
      {[i + 1,mm.toFixed(2),n].map((v, j) => <Text key={j} style={[s.number, { color:p.ink }]}>{v}</Text>)}
    </View>)}
  </Frame>;
}

const whyTitle: Record<WireStage, string> = {
  span: 'Compare equal steps', E: 'From stiffness to modulus', win: 'Add the strips',
  decision: 'A bend is not a verdict', set: 'Compare like with like', wout: 'Who does the work?',
};

function Unload({ d, send, finish }: Controls) {
  const data = wireTrace(d);
  const atZero = data.unloading?.[d.index][1] === 0;
  return <Frame stillContent footer={<Actions label={atZero ? 'Compare' : 'Next reading'}
    press={() => send(atZero ? 'answer' : 'take')} finish={finish} />}>
    <Prompt>{atZero ? 'Back at zero force' : 'Take the load off'}</Prompt>
    <WireTraceFigure {...data} />
    <Body style={s.prose} accessibilityLiveRegion="polite">{atZero
      ? 'Let the reading settle. Compare it with the start of the test.'
      : 'Reduce the pull one step at a time. Follow the diamond as the dial moves back.'}</Body>
  </Frame>;
}

function Entry({ d, send, field }: Controls & { field: WireField }) {
  const { palette: p } = useTheme();
  const { unit, label, places } = wireFields[field];
  const precision = field === 'set' ? 'exact difference' : places === 1 ? 'nearest 0.1 mJ' : 'nearest GPa';
  const spoken = field === 'set' ? 'exact difference in millimetres'
    : places === 1 ? 'in millijoules, to the nearest tenth' : 'in gigapascals, to the nearest whole number';
  const invalid = d.mode === 'invalid';
  return <View style={s.entry}>
    <Text style={[s.caption, { color: p.ink }]}>{bindUnits(`${label} · ${precision}`)}</Text>
    <View style={[s.field, { borderColor: invalid ? p.bad : p.faint, backgroundColor:p.paper }]}>
      <TextInput value={d.raw} onChangeText={raw => send({raw})} inputMode="decimal" returnKeyType="done"
        accessibilityLabel={`${label}, ${spoken}`} aria-invalid={invalid}
        onSubmitEditing={() => send('check')} autoCorrect={false} autoComplete="off"
        style={[s.input, { color:p.ink }]} />
      {!/[a-zA-Z]/.test(d.raw) && <Text aria-hidden style={[s.caption, { color:p.muted }]}>{unit}</Text>}
    </View>
  </View>;
}

function Response({ kind, text }: { kind: 'ok' | 'bad' | 'shown' | 'format'; text: string }) {
  const { palette:p } = useTheme();
  return <View accessibilityLiveRegion="polite" style={s.response}>
    {(kind === 'ok' || kind === 'bad') && <View aria-hidden style={s.mark}>
      <Mark kind={kind} size={19} color={kind === 'ok' ? p.okText : p.badText} />
    </View>}
    <Body style={[s.responseText, { color: kind === 'format' ? p.badText : p.ink }]}>{bindUnits(text)}</Body>
  </View>;
}

function Task(props: Controls) {
  const { d, send, finish } = props;
  const { palette: p } = useTheme();
  const { prompt, detail, options } = wireQuestion(d);
  const retry = d.mode === 'miss';
  const correction = retry || d.mode === 'invalid';
  const field = d.stage === 'span' || d.stage === 'decision' ? null : d.stage;
  return <Frame follow={correction ? 1 : undefined} footer={<Actions label="Check" resultStatus={retry ? 'incorrect' : correction ? 'invalid' : undefined} press={() => send('check')}
    finish={finish} disabled={!d.raw.trim() || d.mode !== 'entry'} />}>
    {d.stage === 'span' && <View style={s.row}>
      <Text style={[s.heading, { color:p.ink }]}>{`Optional · wire ${d.id}`}</Text>
      <Link label="Test setup" press={() => send('setup')} />
      <Instruction>Use paper to track the strip areas.</Instruction>
    </View>}
    <Trace {...props} />
    <Prompt>{prompt}</Prompt>
    <View key="brief" style={s.details}>
      <Body style={s.prose}>{bindUnits(detail)}</Body>
      <Link label="Readings" press={() => send('readings')} />
    </View>
    {correction && <View key="cue" style={s.details}>
      <Response kind={retry ? 'bad' : 'format'} text={(retry ? '**Try again.** ' : '') + checkWire(d.id, d.stage, d.raw).cue} />
      {retry && <Link label="Show answer" press={() => send('show')} />}
    </View>}
    {options ? <View key="choices" accessibilityRole="radiogroup" accessibilityLabel={prompt}
      style={[s.choices, d.stage === 'span' && s.intervals]}>
      {options.map(({id, label}) => {
        const selected = id === d.raw;
        return <LessonRadio key={id} onPress={() => send({raw:id})} accessibilityState={{checked:selected}}
          accessibilityLabel={label.replace(' → ', ' to ')} style={({pressed}) => [
            s.option, d.stage === 'span' && s.interval,
            { backgroundColor: pressed || selected ? p.selectBg : p.page, borderColor:selected ? p.select : p.faint },
          ]}>
          <Text style={[s.answer, { color:selected ? p.forceText : p.ink }]}>{label}</Text>
          {selected && <View style={[s.indicator, { backgroundColor:p.select }]} />}
        </LessonRadio>;
      })}
    </View> : field && <Entry {...props} key="value" field={field} />}
  </Frame>;
}

const advance: Record<WireStage, string> = {
  span: 'Find E', E: 'Work in', win: 'Predict', decision: 'Unload wire', set: 'Work back', wout: 'Finish lesson',
};

function Review(props: Controls) {
  const { d, send, finish } = props;
  const result = wireFeedback(d);
  const shown = result === 'shown';
  const lead = shown ? '**Answer shown.** ' : result === 'retry' ? '**Correct on retry.** ' : '**Correct.** ';
  const last = d.stage === 'wout';
  return <Frame footer={<Actions resultStatus={shown ? 'shown' : 'correct'} label={advance[d.stage]} press={last ? finish : () => send('next')} finish={last ? undefined : finish} />}>
    <Trace {...props} />
    <Response kind={shown ? 'shown' : 'ok'} text={lead + wireReview(d)} />
    <View style={s.row}>
      <Link label="Why?" press={() => send('why')} />
      {last && d.id === 'T' && <Link label="Try wire U" press={() => send('sample')} />}
    </View>
  </Frame>;
}

export function WireTestChallenge({ screen, saved, onDraft, onNext }: {
  screen: ChallengeScreen; saved?: string; onDraft: (value: string) => void; onNext: () => void;
}) {
  const [controls] = useState(() => wireControls(parseWireDraft(saved)));
  const [d, setDraft] = useState(controls.current);
  useEffect(() => () => controls.cancel(), [controls]);

  function finish() {
    controls.finish(d, onNext);
  }

  function send(action: WireAction) {
    const next = controls.send(d, action);
    if (!next) return;
    if (typeof action === 'string') Keyboard.dismiss();
    setDraft(next);
    onDraft(writeWireDraft(next));
    if (action === 'check') {
      if (next.mode === 'hit') feedback.right();
      if (next.mode === 'miss') feedback.wrong();
    } else if (action === 'show' || action === 'why') feedback.reveal();
    else if (action === 'take' || (typeof action === 'object' &&
      ('index' in action || d.stage === 'span' || d.stage === 'decision'))) feedback.pick();
  }

  const props = { d, send, finish };
  if (d.panel === 'release') return <Unload {...props} />;
  if (d.panel !== 'task') return <RecordPage key={d.panel} {...props} screen={screen} />;
  if (wireFeedback(d)) return <Review {...props} />;
  return <Task key={d.id + d.stage} {...props} />;
}

const s = StyleSheet.create({
  row: { flexDirection:'row', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:6 },
  heading: { fontFamily:font.displaySemi, fontSize:20, lineHeight:26 },
  prose: { fontSize:18, lineHeight:25 },
  details: { alignItems:'flex-start', gap:2 },
  link: { minHeight:touch, minWidth:touch, justifyContent:'center', maxWidth:'100%' },
  linkText: { fontFamily:font.bodyMedium, fontSize:16, lineHeight:22, textDecorationLine:'underline' },
  actions: { flexDirection:'row', alignItems:'center', gap:12, flexWrap:'wrap' },
  primary: { flex:1, minWidth:132 },
  instrument: { width:'100%', gap:4, maxWidth:430, alignSelf:'center' },
  navigation: { flexDirection:'row', alignItems:'center', justifyContent:'space-between', gap:4 },
  step: { flex:1, minWidth:touch, maxWidth:60, minHeight:touch, alignItems:'center', justifyContent:'center', borderRadius:radius.s },
  arrow: { fontFamily:font.bodySemi, fontSize:28, lineHeight:36 },
  caption: { fontFamily:font.bodySemi, fontSize:16, lineHeight:22, textAlign:'center' },
  table: { justifyContent:'space-around' },
  cell: { flex:1 },
  number: { flex:1, fontFamily:font.bodyMedium, fontVariant:['tabular-nums'], fontSize:18, lineHeight:25, textAlign:'center' },
  entry: { gap:8 },
  field: { minHeight:touch + 8, flexDirection:'row', alignItems:'center', paddingHorizontal:12,
    borderRadius:radius.s, borderWidth:1, gap:8 },
  input: { minHeight:touch, minWidth:touch, flex:1, fontFamily:font.bodySemi, fontSize:19, textAlign:'center' },
  choices: { gap:8 },
  intervals: { flexDirection:'row', flexWrap:'wrap' },
  option: { minHeight:touch + 4, paddingHorizontal:8, paddingVertical:9, alignItems:'center', justifyContent:'center',
    borderRadius:radius.s, borderWidth:1 },
  interval: { flexGrow:1, flexBasis:60, minWidth:touch },
  answer: { fontFamily:font.bodySemi, fontSize:17, lineHeight:22, textAlign:'center' },
  indicator: { height:3, width:18, borderRadius:2, position:'absolute', bottom:3 },
  response: { flexDirection:'row', gap:7 },
  responseText: { flex:1, fontSize:18, lineHeight:25 },
  mark: { marginTop:3 },
});
