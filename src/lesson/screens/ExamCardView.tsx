// Exam practice: a title, context, figure, then the parts one under another, each with its
// letter, its command word in bold and its marks on the right. Only the current part is open; answered parts fold
// into a reminder with their marks ("2/2"). Every part has one try. A wrong answer shows the right one and scores
// 0 (a build part keeps a mark for each right box), then the next part opens. Each part is its own question.
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { ExamCardScreen, ExamPart } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { materialsUnitCue } from '@/content/materials-display';
import { materialsPlacement, metreFormat } from '../materials/materials-fill';
import { fixed } from '@/physics/format';
import { allFilled, checkBuild, emptyBox, fillBox, solvedFilled, type Filled } from '@/session/build';
import { examBoxRule, matchingExamBuild } from '@/session/exam-build';
import type { Outcome } from '@/session/logic';
import { firstWrongRow } from '@/session/order';
import { alternateMomentumBoxes } from '@/session/momentum-build-orders';
import { examFigure } from '@/session/reveal';
import { shuffled } from '@/session/shuffle';
import { useLessonType } from '../reading';
import { useTheme } from '@/theme/ThemeContext';
import { font, motion } from '@/theme/tokens';
import { asAnswerSentence } from '@/ui/answer-explanation';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton, Mark, OptionCard, OptionList, VerdictFooter, type CardState, type Verdict } from '@/ui/parts';
import { Frame } from '../Frame';
import { CheckButton } from './CheckButton';
import { Instruction } from '../text';
import { ChipRow, EquationBoard, quantityGuide, useResultPhase, type BoxState } from './BuildView';
import { Row, StatementCard, orderInstruction, useOrderEdit, type RowState } from './OrderView';
import { useReadingPages } from './ReadingNav';

type Props = {
  screen: ExamCardScreen;
  /** Stable authored lesson/card key; Practice adds a shuffle salt to screen.id. */
  cardKey?: string;
  figN: number;
  paperFigure?: ReactNode;
  restoredScores?: number[];
  /** A part is answered: its outcome and its marks [got, of]. */
  onPart: (partId: string, o: Outcome, marks: [number, number]) => void;
  onWrong: (partId: string, id: string) => void;
  onNext: () => void;
};

/** What a checked part scored, and what went wrong (for showing the right answer). */
type Checked = { metres?: boolean; got: number; ok: boolean; wrongBoxes: string[]; wrongFrom: number };

const LETTERS = 'abcdef';

/** Marks for a build part: one lost for each wrong box, never below zero. */
export const buildMarks = (marks: number, wrongBoxes: number) => Math.max(0, marks - wrongBoxes);

export function ExamCardView({ screen, cardKey, figN, paperFigure, restoredScores = [], onPart, onWrong, onNext }: Props) {
  const { palette: p } = useTheme();
  const desk = useLessonType();
  const phone = useReadingPages();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotionPref();
  const [at, setAt] = useState(restoredScores.length);
  const [scores, setScores] = useState(restoredScores); // marks got in each answered part
  const complete = at === screen.parts.length;
  const part = screen.parts[Math.min(at, screen.parts.length - 1)];
  const last = at === screen.parts.length - 1;
  const partKey = cardKey && cardKey + '.' + part.id;
  const names: Readonly<Record<string, string>> | undefined = examBoxRule(cardKey, part.id)?.names;

  // the open part's answer (reset when the next part opens)
  const [pick, setPick] = useState<string | null>(null);
  const [filled, setFilled] = useState<Filled>(() => emptyOf(part));
  const [active, setActive] = useState<string | null>(null);
  const [rows, setRows] = useState<(string | null)[]>(() => (part.kind === 'order' ? part.steps.map(() => null) : []));
  const [checked, setChecked] = useState<Checked | null>(null);
  const resultPhase = useResultPhase(part.kind === 'build' && checked !== null, reduced);

  const options = useMemo(() => (part.kind === 'choice' ? shuffled(part.options, `${screen.id}.${part.id}`) : []), [part, screen.id]);
  const pool = useMemo(() => (part.kind === 'order' ? shuffled(part.steps, `${screen.id}.${part.id}`) : []), [part, screen.id]);

  const { followBlock, edit, resetTarget } = useOrderEdit(pool, setRows);
  const ready = part.kind === 'choice' ? pick !== null : part.kind === 'build' ? allFilled(filled) : !rows.includes(null);

  const check = () => {
    if (!ready || complete || checked) return;
    const key = part.id;
    let c: Checked;
    if (part.kind === 'choice') {
      const ok = part.options.find((o) => o.id === pick)?.correct === true;
      if (!ok && pick) onWrong(key, pick);
      c = { got: ok ? part.marks : 0, ok, wrongBoxes: [], wrongFrom: -1 };
    } else if (part.kind === 'build') {
      const b = matchingExamBuild(cardKey, part, filled);
      const res = checkBuild(b, filled);
      res.wrongBoxes.forEach((box) => onWrong(key, filled[box]!));
      if (!res.ok) setFilled(solvedFilled(b));
      c = { metres: materialsPlacement(partKey, filled, res.wrongBoxes) === 'metres',
        got: buildMarks(part.marks, res.wrongBoxes.length), ok: res.ok, wrongBoxes: res.wrongBoxes, wrongFrom: -1 };
    } else {
      const k = firstWrongRow({ id: key, kind: 'order', prompt: '', steps: part.steps, hint: '', why: '' }, rows);
      if (k >= 0) onWrong(key, rows[k]!);
      c = { got: k < 0 ? part.marks : 0, ok: k < 0, wrongBoxes: [], wrongFrom: k };
    }
    if (c.ok) feedback.right();
    else if (!c.got) feedback.wrong();
    onPart(key, c.ok ? 'independent' : c.got > 0 ? 'assisted' : 'revealed', [c.got, part.marks]);
    setChecked(c);
  };

  const nextPart = () => {
    if (!checked || complete || last) return;
    const nextAt = at + 1;
    const np = screen.parts[nextAt];
    setScores([...scores, checked.got]);
    setAt(nextAt);
    setPick(null);
    setFilled(emptyOf(np));
    setActive(null);
    resetTarget();
    setRows(np.kind === 'order' ? np.steps.map(() => null) : []);
    setChecked(null);
  };

  const placeResult = phone || part.kind !== 'build' || resultPhase === 'ready';
  let verdict: Verdict | null = null;
  if (placeResult && checked) {
    const marks = `${checked.got}/${part.marks} ${part.marks === 1 ? 'mark' : 'marks'}.`;
    const correctChoice = part.kind === 'choice' && !checked.ok ? part.options.find((o) => o.correct) : undefined;
    const answer = correctChoice ? ` ${asAnswerSentence(`Answer: ${correctChoice.label}`)}` : '';
    // A replacement on the board is not a value the pupil got right. Name
    // the changed quantity, rather than asking them to infer it from colour.
    const correction = checked.metres ? metreFormat
      : checked.wrongBoxes.length ? 'Corrected: ' + checked.wrongBoxes.map(b => names?.[b] ?? b).join(', ') + '.'
      : checked.wrongFrom >= 0 ? 'First misplaced line: ' + (checked.wrongFrom + 1) + '.'
      : '';
    verdict = {
      tone: checked.ok ? 'ok' : checked.got ? 'neutral' : 'bad',
      status: checked.ok ? 'correct' : checked.got ? 'partial' : 'incorrect',
      title: checked.ok ? 'Correct!' : checked.got ? 'Partly correct' : 'Not quite',
      text: marks + answer + (correction ? ' ' + correction : ''),
      why: part.why,
    };
  }

  // ── the open part's body ──
  let body: ReactNode = null;
  if (part.kind === 'choice') {
    const right = part.options.find((o) => o.correct)?.id;
    const stateOf = (id: string): CardState => (checked ? (id === right ? 'right' : id === pick ? 'wrong' : 'dim') : pick === id ? 'selected' : 'idle');
    body = (
      <OptionList>
        {options.filter(o => !phone || !checked || o.id === pick || o.id === right).map((o) => (
          <OptionCard
            key={o.id}
            label={o.label}
            state={stateOf(o.id)} checked={pick === o.id}
            disabled={checked !== null}
            onPress={() => {
              if (checked || pick === o.id) return;
              feedback.pick();
              setPick(o.id);
            }}
          />
        ))}
      </OptionList>
    );
  } else if (part.kind === 'build') {
    const freewheelReview = checked !== null && cardKey === 'conservation/freewheel' && part.id === 'a'
      && width <= 520 && height <= 680;
    // Part (a) displays 2.94 kW. The checked calculation needs its full
    // 2.943 kW to justify 58.9%, not 58.8%. Keep the issued chips unchanged.
    const first = screen.parts[0];
    const board = checked && cardKey === 'power/crane' && part.id === 'b' && first.kind === 'build'
      ? { ...part.build, chips: part.build.chips.map(chip => chip.id === 'useful'
        ? { ...chip, label: `${fixed(first.build.result.value, 3)} ${first.build.result.unit}` } : chip) }
      : part.build;
    const boxState = (b: string): BoxState => {
      if (checked) return checked.wrongBoxes.includes(b) ? 'shown' : 'right';
      if (active === b) return 'active';
      return filled[b] === null ? 'empty' : 'filled';
    };
    const tapBox = (b: string) => {
      if (checked) return;
      feedback.pick();
      if (filled[b] !== null) {
        setFilled(emptyBox(filled, b));
        setActive(b);
      } else setActive(active === b ? null : b);
    };
    const used = new Set(Object.values(filled).filter((x): x is string => x !== null));
    body = (
      <>
        <EquationBoard
          build={board}
          boxLabels={names}
          filled={filled}
          boxState={boxState}
          disabled={checked !== null}
          onTapBox={tapBox}
          resultPhase={resultPhase}
          compact={Boolean(paperFigure) || freewheelReview}
        />
        {(!checked || !phone) && <ChipRow
          guide={phone && !checked ? quantityGuide(filled, active, tapBox, names) : undefined}
          unitCue={partKey ? materialsUnitCue(partKey) : undefined}
          chips={part.build.chips}
          boxes={part.build.boxes}
          alternate={alternateMomentumBoxes(cardKey && cardKey + '.' + part.id, part.build)}
          order={`${screen.id}.${part.id}`}
          used={used}
          dim={checked !== null}
          compact={phone || Boolean(paperFigure)}
          disabled={checked !== null}
          onTap={(chip) => {
            if (checked || allFilled(filled)) return;
            feedback.pick();
            setFilled(fillBox(filled, chip, active));
            setActive(null);
          }}
        />}
      </>
    );
  } else {
    const shownRows = checked && !checked.ok ? part.steps.map((s) => s.id) : rows;
    const rowState = (i: number): RowState => (checked ? (checked.ok || i < checked.wrongFrom ? 'right' : 'shown') : rows[i] === null ? 'empty' : 'filled');
    const placed = new Set(rows.filter((r): r is string => r !== null));
    const text = (id: string | null) => part.steps.find((s) => s.id === id)?.text ?? '';
    body = (
      <>
        {shownRows.map((id, i) => phone && !checked && !id ? null : (
          <Row
            key={'slot-' + i}
            n={i + 1}
            text={id ? text(id) : null}
            itemKey={id ?? ''}
            state={rowState(i)}
            greenDelay={reduced ? 0 : i * motion.stagger}
            disabled={checked !== null}
            onPress={() => {
              feedback.pick();
              edit(rows.map((r, j) => (j === i ? null : r)), id ?? undefined);
            }}
          />
        ))}
        {!checked &&
          pool
            .filter((s) => !placed.has(s.id))
            .map((s) => (
              <StatementCard
                key={'choice-' + s.id}
                blockId={s.id}
                text={s.text}
                disabled={false}
                onPress={() => {
                  const k = rows.indexOf(null);
                  if (k < 0) return;
                  feedback.pick();
                  edit(rows.map((r, j) => (j === k ? s.id : r)), s.id);
                }}
              />
            ))}
      </>
    );
  }

  const instruction = desk
    ? part.kind === 'order' ? 'Choose the statements in order. You have one attempt.'
      : part.kind === 'build' ? 'Fill the boxes. You have one attempt.' : 'Choose one answer. You have one attempt.'
    : part.kind === 'choice' ? 'Tap an answer, then Check. One try.' : part.kind === 'build' ? 'One try.' : phone && !checked ? orderInstruction(rows) : 'Tap the statements in order. One try.';
  const total = screen.parts.reduce((n, x) => n + x.marks, 0);

  return (
    <Frame
      fig={paperFigure ?? (screen.fig && <Sheet fig={examFigure(screen.fig, cardKey, part.id, complete || (!!checked && last))} n={figN} />)}
      footer={complete ? <MainButton label="Continue" onPress={onNext} /> : <CheckButton onPress={check} disabled={!ready || checked !== null} />}
      calculation={phone ? resultPhase : null}
      answerFooter={verdict ? <VerdictFooter measuring={resultPhase === 'revealing'} verdict={verdict} previewWhy={false} button={last ? { label: 'Continue', onPress: onNext } : { label: 'Next part', onPress: nextPart }} /> : null}
      followBlock={part.kind === 'order' && !checked && !complete ? followBlock : undefined}
      follow={at} scrollToTop={phone ? at : undefined}
      // Removing the value bank can move a checked calculation to another page.
      // Keep its exact result in view when the verdict arrives.
      endInView={phone && resultPhase ? 2 : undefined}
    >
      <View style={styles.head}>
        <Text accessibilityRole="header" style={[styles.paperTitle, desk?.prompt, { color: p.ink }]}>Exam practice</Text>
        <Text style={[styles.paperTotal, desk?.cue, { color: p.muted }]}>{`${total} ${total === 1 ? 'mark' : 'marks'}`}</Text>
      </View>
      <Text style={[styles.context, desk?.answer, { color: p.ink }]} maxFontSizeMultiplier={1.3}>
        {screen.context}
      </Text>
      {screen.parts.slice(0, at).map((x, i) => (
        <FoldedPart key={x.id} letter={LETTERS[i]} part={x} got={scores[i]} />
      ))}
      {!complete && <>
        <PartHead letter={LETTERS[at]} part={part} />
        {!checked && (paperFigure ? part.kind === 'build' && <Instruction>{desk ? 'Choose values to fill the boxes.' : 'Tap values to fill the boxes.'}</Instruction> : <Instruction>{instruction}</Instruction>)}
        {body}
      </>}
    </Frame>
  );
}

function emptyOf(part: ExamPart): Filled {
  return part.kind === 'build' ? Object.fromEntries(Object.keys(part.build.boxes).map((b) => [b, null])) : {};
}

/** "(b) Calculate the work done by the pull.   [2]" */
function PartHead({ letter, part }: { letter: string; part: ExamPart }) {
  const { palette: p } = useTheme();
  const desk = useLessonType();
  return (
    <View style={styles.partHead} accessible accessibilityLabel={`Part ${letter}. ${part.command} ${part.text} ${part.marks} ${part.marks === 1 ? 'mark' : 'marks'}.`}>
      <Text style={[styles.partText, desk?.body, { color: p.ink }]} maxFontSizeMultiplier={1.3}>
        <Text style={styles.bold}>{`(${letter}) `}</Text>
        <Text style={styles.bold}>{part.command}</Text>
        {` ${part.text}`}
      </Text>
      <Text style={[styles.marks, desk?.cue, { color: p.muted }]}>{`[${part.marks}]`}</Text>
    </View>
  );
}

/** Earlier wording still matters in a linked calculation; let the line wrap. */
function FoldedPart({ letter, part, got }: { letter: string; part: ExamPart; got: number }) {
  const { palette: p } = useTheme();
  const desk = useLessonType();
  const full = got === part.marks;
  const score = `Part ${letter}: ${got} of ${part.marks} ${part.marks === 1 ? 'mark' : 'marks'}.`;
  return (
    <View style={[styles.folded, { borderColor: p.line }]} accessible
      accessibilityLabel={`${score} ${part.command} ${part.text}`}>
      <Text style={[styles.foldedText, desk?.cue, { color: p.muted }]}>
        <Text style={styles.bold}>{`(${letter}) ${part.command}`}</Text>
        {` ${part.text}`}
      </Text>
      {(full || got === 0) && <Mark kind={full ? 'ok' : 'bad'} color={full ? p.ok : p.bad} size={14} />}
      <Text style={[styles.score, desk?.cue, { color: full ? p.okText : got ? p.ink : p.badText }]}>{`${got}/${part.marks}`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  paperTitle: { fontFamily: font.bodyBold, fontSize: 20 },
  paperTotal: { fontFamily: font.bodySemi, fontSize: 15 },
  head: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' },
  context: { fontFamily: font.body, fontSize: 16, lineHeight: 24 },
  partHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  partText: { flex: 1, fontFamily: font.body, fontSize: 17, lineHeight: 25 },
  bold: { fontFamily: font.bodyBold },
  marks: { fontFamily: font.mono, fontSize: 14, paddingTop: 3 },
  folded: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderTopWidth: 1, borderBottomWidth: 1, paddingVertical: 8 },
  foldedText: { flex: 1, fontFamily: font.body, fontSize: 16, lineHeight: 23 },
  score: { fontFamily: font.monoBold, fontSize: 14 },
});
