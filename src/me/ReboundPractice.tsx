import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Svg, { Circle, Path, Rect, Text as SvgText } from 'react-native-svg';
import { reboundPractice } from '@/session/storage';
import { reviews, tasks } from '@/session/knowledge/rebound';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { MainButton, OptionCard, OptionList } from '@/ui/parts';
import { feedback } from '@/ui/feedback';
import { useStudyClock } from '@/ui/useStudyClock';

type Snapshot = Awaited<ReturnType<typeof reboundPractice.load>>;
type Action = Parameters<typeof reboundPractice.act>[1]['action'];

type Props = { fallback?: ReactNode; replace?: boolean };

export function ReboundPractice(props: Props) {
  return process.env.EXPO_PUBLIC_REBOUND_PILOT === '1' ? <Practice {...props} /> : props.fallback;
}

function Flight({ index }: { index: number }) {
  const { palette: p } = useTheme();
  return <Svg width="100%" height={76} viewBox="0 0 280 76">
    {index === 2 ? <>
      <SvgText x={91} y={61} textAnchor="end" fill={p.ink} fontSize={17}>4 m/s</SvgText>
      <SvgText x={177} y={29} fill={p.ink} fontSize={17}>+</SvgText>
      <Rect x={105} y={5} width={34} height={32} rx={3} stroke={p.draw} strokeWidth={2} fill={p.drawFill} />
      <Path d="M122 42v28l-6 -7m6 7l6 -7 M163 64V16l-6 7m6 -7l6 7" stroke={p.draw} strokeWidth={3} fill="none" />
    </> : <>
      <Path d="M10 38H270" stroke={p.line} strokeDasharray="5 5" />
      <Path d={index ? 'M34 4V72' : 'M246 4V72'} stroke={p.draw} strokeWidth={5} />
      {[0, 1].map(i => {
        const x = index ? (i ? 53 : 211) : (i ? 227 : 42);
        const y = i ? 57 : 19;
        const length = (i ? 1 : index ? 2 : 3) * 51;
        const direction = index === i ? 1 : -1;
        return <VelocityArrow key={i} x={x} y={y} dx={direction * length} puck={!!index} />;
      })}
    </>}
  </Svg>;
}

function VelocityArrow({ x, y, dx, puck }: { x: number; y: number; dx: number; puck: boolean }) {
  const { palette: p } = useTheme();
  const edge = { stroke: p.draw, strokeWidth: 2, fill: p.drawFill };
  const tip = -Math.sign(dx) * 9;
  return <>
    {puck ? <Rect {...edge} x={x-12} y={y-6} width={24} height={12} rx={4} /> : <Circle {...edge} cx={x} cy={y} r={10} />}
    <Path d={`M${x + Math.sign(dx)*16} ${y}h${dx}l${tip} -7m${-tip} 7l${tip} 7`} stroke={p.forceText} strokeWidth={3} fill="none" />
  </>;
}

function Practice({ fallback, replace }: Props) {
  const { palette: p } = useTheme();
  const [view, setView] = useState<Snapshot>(null);
  const [error, setError] = useState(false);
  const [pick, setPick] = useState<number>();
  const [reload, refresh] = useState(0);
  const busy = useRef(false);
  const now = useStudyClock();
  const [wake, setWake] = useState(0);
  const deadline = view?.phase === 'wait' ? view.due : undefined;
  useEffect(() => {
    if (deadline === undefined) return;
    const timer = setTimeout(() => setWake(Date.now()), Math.max(0, deadline - Date.now()));
    return () => clearTimeout(timer);
  }, [deadline, now]);
  useFocusEffect(useCallback(() => {
    let live = true;
    reboundPractice.load(Date.now()).then(next => {
      if (live) { setView(next); setPick(undefined); setError(false); }
    }).catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [reload]));
  async function act(action: Action) {
    if (!view || busy.current) return;
    busy.current = true;
    try {
      const next = await reboundPractice.act(view.log, { action, at: Date.now() });
      setView(next);
      if (typeof action === 'number') {
        setPick(undefined);
        if (next.rows.at(-1)?.result === 'miss') feedback.wrong();
        else feedback.right();
      } else feedback.pick();
    } catch { setError(true); }
    finally { busy.current = false; }
  }
  const body = { color: p.ink, fontFamily: font.body, fontSize: 17, lineHeight: 24 };
  const link = (label: string, press: () => void) =>
    <Pressable key={label} accessibilityRole="button" onPress={press} style={{ minHeight: 46, justifyContent: 'center' }}>
      <Text style={[body, { color: p.forceText, fontFamily: font.bodySemi }]}>{label}</Text>
    </Pressable>;
  if (error) return <>{fallback}<Text style={body}>Practice unavailable. Your lesson marks are safe.</Text>
    {link('Reload practice', () => refresh(n => n + 1))}</>;
  if (!view) return fallback;
  const { phase, topic, explanation, index, hinted, rows, due } = view;
  const task = tasks[index];
  const waiting = phase === 'wait' && Math.max(now.getTime(), wake) < due;
  return <><View testID="rebound-practice" style={{ gap: 10, paddingVertical: 18, borderTopWidth: 1, borderColor: p.line }}>
    <Text style={[body, { color: p.muted }]}>Momentum · Ungraded practice</Text>
    <Text accessibilityRole="header" style={{ color: p.ink, fontFamily: font.displaySemi, fontSize: 23 }}>
      {phase === 'offer' ? topic ? reviews[topic][0] : 'Which step was tricky?' :
        phase === 'answer' ? task.name : 'Your practice'}</Text>
    {phase !== 'answer' && rows.map(row => <Text key={row.id} style={[body, { fontFamily: font.bodySemi }]}>
      {tasks[row.task].name} · {row.result === 'solo' ? 'On your own' : row.result === 'miss' ? 'Answer shown' : 'With a hint'}
    </Text>)}
    {!!explanation && <Text accessibilityLiveRegion="polite" style={body}>{explanation}</Text>}
    {phase === 'offer' && topic && !explanation && <Text style={body}>{topic === 'sign'
      ? 'Which way does the trolley move after it hits the wall?' : 'What mass in kilograms belongs in the equation?'}</Text>}
    {phase === 'offer' && !explanation && (topic ? link(topic === 'sign' ? 'Explain the sign' : 'Convert grams to kilograms', () => act(topic)) :
      (Object.keys(reviews) as (keyof typeof reviews)[]).map(t => link(reviews[t][0], () => act(t))))}
    {phase === 'answer' ? <>
      <Flight index={index} />
      <Text style={body}>{task.prompt}</Text>
      <OptionList columns={2} accessibilityLabel="Choose a signed value">
        {task.answers.map((n, i) => <OptionCard compact key={i} label={n === 0 ? '0' : (n > 0 ? '+' : '−') + Math.abs(n)}
          state={pick === i ? 'selected' : 'idle'} onPress={() => { feedback.pick(); setPick(i); }} />)}
      </OptionList>
      {hinted ? <Text style={body}>{task.hint}</Text> : link('Hint', () => act('hint'))}
      <MainButton label="Check" disabled={pick === undefined} onPress={() => pick !== undefined && act(pick)} />
    </> : waiting ? <Text style={body}>Next check on {new Date(due).toLocaleString('en-GB', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}.</Text>
      : phase !== 'done' && <MainButton label={phase === 'wait' ? 'Try the weekly check' : 'Try another rebound'} onPress={() => act('start')} />}
  </View>{!replace && fallback}</>;
}
