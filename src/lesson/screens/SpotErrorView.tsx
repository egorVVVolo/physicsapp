// Spot the error: a worked solution as a page of an exercise book; tap the one wrong line, then Check.
// Right: strike through the error and show its correction below the line or in the verdict.
// Wrong: the hint of the line picked. Tries: two in the story, one in the Skill check; then the mistake is shown.
import { useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LessonRadio } from '@/ui/LessonRadio';
import type { SpotErrorScreen } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { outcomeOf, STORY_TRIES, type Outcome, type Phase } from '@/session/logic';
import { revealed } from '@/session/reveal';
import { resumeSpotError } from '@/session/spot-error';
import { useLessonType } from '../reading';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useRightSound } from '../puzzle';
import { Rise } from '@/ui/motion';
import { Mark, VerdictFooter, type Verdict } from '@/ui/parts';
import { Frame } from '../Frame';
import { CheckButton } from './CheckButton';
import { Body, Instruction, Prompt, Title } from '../text';

type Props = {
  screen: SpotErrorScreen; figN: number; phase: Phase;
  onOutcome: (o: Outcome) => void; onWrong: (id: string) => void; onNext: () => void;
  spotKey?: string; inline?: boolean; diagram?: ReactNode;
  restoredMisses?: readonly string[]; restoredOutcome?: Outcome;
};
type Status = 'answering' | 'retry' | 'right' | 'revealed';

export function SpotErrorView({
  screen, spotKey, figN, phase, onOutcome, onWrong, onNext, inline = false, diagram, restoredMisses, restoredOutcome,
}: Props) {
  const playRight = useRightSound(screen.id);
  const { width, height } = useWindowDimensions();
  const { palette: p } = useTheme();
  const desk = useLessonType();
  const tries = phase === 'check' ? 1 : STORY_TRIES;
  const wrongLine = screen.lines.find((l) => l.wrong)!;
  const [resume] = useState(() => resumeSpotError(screen.lines, restoredMisses, restoredOutcome, phase));
  const [sel, setSel] = useState(resume.selected);
  const [missed, setMissed] = useState(resume.missed);
  const [status, setStatus] = useState<Status>(resume.status);
  const pendingReveal = useRef(resume.status === 'revealed' && restoredOutcome === undefined);
  const locked = status === 'right' || status === 'revealed';

  const check = () => {
    if (!sel || status !== 'answering' || missed.includes(sel)) return;
    if (sel === wrongLine.id) {
      playRight();
      onOutcome(outcomeOf(missed.length, phase));
      setStatus('right');
      return;
    }
    feedback.wrong();
    onWrong(sel);
    const m = [...missed, sel];
    setMissed(m);
    if (m.length >= tries) {
      onOutcome(outcomeOf(m.length, phase));
      setStatus('revealed');
    } else setStatus('retry');
  };

  function continueAfterFeedback() {
    // An interrupted save can retain the final miss without its corresponding outcome.
    if (pendingReveal.current && restoredOutcome === undefined) {
      pendingReveal.current = false;
      onOutcome('revealed');
    }
    onNext();
  }

  let verdict: Verdict | null = null;
  let button = { label: 'Continue', onPress: continueAfterFeedback };
  const lineNo = screen.lines.indexOf(wrongLine) + 1;
  if (status === 'retry') {
    verdict = { tone: 'bad', title: 'Not quite', text: screen.lines.find((l) => l.id === sel)?.hint ?? 'That line is right. Look again.' };
    button = {
      label: 'Try again',
      onPress: () => {
        setSel(null);
        setStatus('answering');
      },
    };
  }
  // Keep the three graph notes together. A fourth, corrected row would push
  // the last note behind the verdict on a short phone, so put the fix in it.
  const graphNotes = inline && (screen.id === 'same-height-log' || screen.id === 'area-reasoning');
  const correction = graphNotes && wrongLine.fix ? `Line ${lineNo}: ${wrongLine.fix}` : undefined;
  if (status === 'right') verdict = { tone: 'ok', title: 'Correct!', text: correction, why: screen.why };
  if (status === 'revealed') verdict = { tone: 'bad', status: 'shown', title: 'Not quite', text: correction ?? `The mistake is in line ${lineNo}.`, why: screen.why };

  // These long notebooks otherwise push the correction below the fold on a short phone.
  // Show the actual slip next to the fix (not the incorrect calculations that follow it).
  // Before the last try the pupil sees only their own selection and its original hint.
  const notebook = !inline && width <= 520 && height <= 680
    || spotKey === 'momentum/dropped-sign' || spotKey === 'momentum/drop-error'
    || spotKey === 'moments/pole-error' || spotKey === 'collisions/gliders';
  if (notebook && verdict) {
    const line = locked ? wrongLine : screen.lines.find(l => l.id === sel)!;
    const label = `Line ${screen.lines.indexOf(line) + 1}`;
    const sheet = locked && screen.fig && <Sheet fig={revealed(screen.fig)} n={figN} />;
    // Cancel Sheet's negative margins inside the Why viewport, not on the lesson page.
    const figure = sheet ? <View style={{ paddingHorizontal: 12 }}>{sheet}</View> : sheet;
    const chosen = status === 'revealed' ? screen.lines.findIndex(l => l.id === sel) : -1;
    return <Frame key="review" center footer={null} answerFooter={<VerdictFooter button={button} previewWhy={false}
      verdict={{ ...verdict, text: undefined }}
      announcement={locked ? label + (line.fix ? ' corrected: ' + line.fix : ' contains the first mistake.') : verdict.text}
      explanation={locked && (diagram ?? figure)} />}>
      <View style={styles.heading}>
        <Instruction>{chosen >= 0 ? `You chose line ${chosen + 1}. First mistake: line ${lineNo}.`
          : locked ? `${label} · first mistake` : `${label} · your choice`}</Instruction>
        <Body style={locked && { textDecorationLine: 'line-through', textDecorationColor: p.bad, color: p.badText }}>{line.text}</Body>
      </View>
      {locked && line.fix
        ? <View style={[styles.repair, { backgroundColor: p.okBg }]} accessible accessibilityLabel={`Fixed: ${line.fix}`}>
          <Text style={[styles.fixLabel, { color: p.okText }]}>FIXED</Text>
          <Body style={{ color: p.okText }}>{line.fix}</Body>
        </View> : verdict.text && <Body>{verdict.text}</Body>}
    </Frame>;
  }

  const paper = [styles.page, { backgroundColor: p.paper, borderColor: p.paperLine }];
  const rows = screen.lines.map((line, i) => {
    const struck = locked && line.wrong;
    const picked = sel === line.id;
    const missedNow = status === 'retry' && picked;
    const tried = missed.includes(line.id) && !missedNow;
    const border = struck || missedNow ? p.bad : picked && status === 'answering' ? p.select : inline ? p.lineStrong : 'transparent';
    const bg = struck ? p.badBg : missedNow ? p.badBg : picked && status === 'answering' ? p.selectBg : 'transparent';
    return (
      <View key={line.id}>
        <LessonRadio
          accessibilityState={{ checked: picked, disabled: status !== 'answering' || tried }}
          accessibilityLabel={`Line ${i + 1}: ${line.text}${struck ? ', wrong' : missedNow ? ', this line is right' : ''}`}
          disabled={status !== 'answering' || tried}
          onPress={() => {
            if (picked || status !== 'answering' || tried) return;
            feedback.pick();
            setSel(line.id);
          }}
          style={[styles.line, inline && styles.step, { borderColor: border, backgroundColor: bg }]}
        >
          <Text style={[styles.no, inline && styles.stepNumber, { color: p.faint }]}>{i + 1}</Text>
          <Text
            style={[styles.text, inline && styles.stepText, desk?.answer, { color: struck ? p.badText : tried ? p.faint : p.ink }, struck && { textDecorationLine: 'line-through', textDecorationColor: p.bad }]}
            maxFontSizeMultiplier={1.3}
          >
            {line.text}
          </Text>
        </LessonRadio>
        {struck && line.fix && !correction && (
          <Rise>
            <View style={[styles.fix, { backgroundColor: p.okBg, borderColor: p.ok }]} accessible accessibilityLabel={`Fixed: ${line.fix}`}>
              <Mark kind="ok" color={p.ok} size={16} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.fixLabel, { color: p.okText }]}>FIXED</Text>
                <Text style={[styles.text, desk?.answer, { color: p.okText }]}>{line.fix}</Text>
              </View>
            </View>
          </Rise>
        )}
      </View>
    );
  });
  return (
    <Frame
      follow={graphNotes && verdict ? 1 : undefined}
      fig={!diagram && screen.fig && <Sheet fig={locked ? revealed(screen.fig) : screen.fig} n={figN} />}
      footer={<CheckButton onPress={check} disabled={!sel || status !== 'answering'} />}
      answerFooter={verdict ? <VerdictFooter verdict={verdict} button={button} /> : null}
    >
      {inline ? <View style={styles.heading}>
        <Title>{status === 'answering' ? desk ? 'Find the first mistake' : 'Tap the wrong line' : locked ? 'First mistake' : 'Your choice'}</Title>
        <Body style={[styles.context, desk?.answer, { color: p.muted }]}>{screen.prompt}</Body>
      </View> : <Prompt>{screen.prompt}</Prompt>}
      {diagram}
      {!inline && status === 'answering' && <Instruction>{desk ? 'Choose the first incorrect line.' : 'Tap the wrong line, then Check.'}</Instruction>}
      {notebook
        ? rows.map((row, i) => i % 2 === 0 && (
          <View key={row.key} accessibilityRole="radiogroup" style={paper}
            accessibilityLabel={`Choose one line from all ${rows.length}. Lines ${i + 1} to ${Math.min(i + 2, rows.length)}.`}>
            {rows.slice(i, i + 2)}
          </View>
        ))
        : <View style={inline ? styles.steps : paper} accessibilityRole="radiogroup">{rows}</View>}
    </Frame>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 7 },
  repair: { borderRadius: radius.m, padding: 14, gap: 4 },
  context: { fontSize: 17, lineHeight: 24 },
  steps: { gap: 10 },
  step: { minHeight: 58, borderRadius: radius.m, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 11 },
  stepNumber: { fontFamily: font.bodySemi, fontSize: 16, width: 15 },
  stepText: { fontFamily: font.bodyMedium, fontSize: 18, lineHeight: 25 },
  page: { borderWidth: 1, borderRadius: radius.m, padding: 8, gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: touch, borderWidth: 2, borderRadius: radius.s, paddingHorizontal: 10, paddingVertical: 8 },
  no: { fontFamily: font.mono, fontSize: 13, width: 14, textAlign: 'right' },
  text: { fontFamily: font.body, fontSize: 16, lineHeight: 23, flex: 1 },
  fix: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4, marginLeft: 26, borderWidth: 2, borderRadius: radius.s, paddingHorizontal: 10, paddingVertical: 8 },
  fixLabel: { fontFamily: font.mono, fontSize: 11, letterSpacing: 1.2 },
});
