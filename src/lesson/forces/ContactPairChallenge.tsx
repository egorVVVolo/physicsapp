import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import type { ChallengeScreen } from '@/content/types';
import {
  assessTransfer, cartInputs, solveCarts, solveTransfer, transferInputs,
  type CartBoundary, type CartInput, type Direction, type TransferInput, type TransferVerdict,
} from '@/physics/contact-pair';
import { fixed, signed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { LessonRadio } from '@/ui/LessonRadio';
import { MainButton, Mark } from '@/ui/parts';
import { FeedbackAnnouncement } from '@/ui/AnswerFeedbackPanel';
import { answerInk, desktopAnswer, useDesktopAnswer } from '@/ui/desktop-answer';
import { verdictActivation } from '@/ui/verdict-activation';
import { Frame } from '../Frame';
import { fraction, variable } from '../math';
import { MathDisplay } from '../MathDisplay';
import { Body, Prompt } from '../text';
import { ContactCartsFigure } from './ContactCartsFigure';
import { ParcelContactFigure } from './ParcelContactFigure';
import {
  applyContact, arrows, contactResult, forceEntryLimit, parseContactDraft, readNewtons,
  type CartChoice, type CartDraft, type ContactAction, type TransferDraft,
} from './contact-draft';

type Dispatch = (action: ContactAction) => void;
type Navigation = { send: Dispatch; finish: () => void };
type Option<T> = readonly [id: T, label: string, spoken?: string];

/** A second tap must not also hit a newly enabled Check or Finish in the same spot. */
function Action({ label, press, disabled, guardTap, resultStatus }: {
  label: string; press: () => void; disabled?: boolean; guardTap?: boolean; resultStatus?: 'correct' | 'incorrect' | 'invalid';
}) {
  const [locked, setLocked] = useState(!!guardTap);
  useEffect(() => {
    if (!locked) return;
    const timer = setTimeout(() => setLocked(false), 240);
    return () => clearTimeout(timer);
  }, [locked]);
  return <MainButton label={label} onPress={press} disabled={disabled || locked} keepToneWhenDisabled={locked} resultStatus={resultStatus} />;
}

function Choices<T extends string>({ name, options, value, choose }: {
  name: string; options: readonly Option<T>[]; value?: T; choose: (value: T) => void;
}) {
  const { palette: p } = useTheme();
  return <View style={s.choices} accessibilityRole="radiogroup" accessibilityLabel={name}>
    {options.map(([id, label, spoken]) => {
      const picked = id === value;
      return <LessonRadio key={id} accessibilityState={{ checked: picked }} accessibilityLabel={spoken ?? label}
        onPress={() => { if (!picked) choose(id); }}
        style={({ pressed }) => [s.option, {
          backgroundColor: pressed || picked ? p.selectBg : p.page,
          borderColor: picked ? p.select : p.lineStrong, borderWidth: picked ? 2 : 1,
        }]}>
        <Text style={[s.optionLabel, { color: picked ? p.forceText : p.ink }]}>{label}</Text>
        {picked && <View style={[s.underline, { backgroundColor: p.select }]} />}
      </LessonRadio>;
    })}
  </View>;
}

function Link({ label, press }: { label: string; press: () => void }) {
  const { palette: p } = useTheme();
  return <Pressable accessibilityRole="button" onPress={press}
    style={({ pressed }) => [s.link, { opacity: pressed ? 0.7 : 1 }]}>
    <Text style={[s.linkText, { color: p.muted }]}>{label}</Text>
  </Pressable>;
}

/** Unlike paged body copy, this result stays next to the button on every part.
 * The Why route still opens the original interactive model and saved draft. */
function ContactVerdict({ correct, cue, label, press, why }: {
  correct: boolean; cue: string; label: string; press: () => void; why: () => void;
}) {
  const { palette: p } = useTheme();
  const desktop = useDesktopAnswer();
  const { width } = useWindowDimensions();
  const narrow = width < 360;
  const tone = correct ? 'ok' : 'bad';
  const ink = answerInk(p, tone);
  const title = correct ? 'Correct' : 'Not quite';
  const panel = useRef<ComponentRef<typeof View>>(null);
  const [moveFocus] = useState(() => verdictActivation().moveFocus);
  useEffect(() => {
    if (Platform.OS !== 'web' || !moveFocus) return;
    const frame = requestAnimationFrame(() => {
      if (document.activeElement !== document.body || !(panel.current instanceof HTMLElement)) return;
      panel.current.querySelector<HTMLElement>('[aria-label="Why?"]')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [moveFocus]);
  return <View ref={panel} testID="contact-feedback"
    style={[s.response, { backgroundColor: ink.paper, borderColor: ink.paper }]}>
    <FeedbackAnnouncement message={title + '. ' + cue} />
    <View style={s.responseHead}>
      <View style={s.responseTitle}>
        <View style={[s.mark, narrow && s.smallMark, { backgroundColor: p.paper }]} aria-hidden accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"><Mark kind={tone} size={20} color={ink.ink} /></View>
        <Text accessibilityRole="header" style={[s.verdictTitle, desktop && desktopAnswer.title, { color: ink.ink }]}>{title}</Text>
      </View>
      <Pressable onPress={why} accessibilityRole="button" accessibilityLabel="Why?"
        style={({ pressed }) => [s.why, narrow && s.smallWhy, { backgroundColor: p.paper, opacity: pressed ? .7 : 1 }]}>
        <Text style={[s.whyText, desktop && desktopAnswer.cue, { color: ink.ink }]}>Why?</Text>
      </Pressable>
    </View>
    <Body style={[s.responseText, desktop && desktopAnswer.cue, { color: p.ink }]}>{cue}</Body>
    <Action label={label} press={press} guardTap resultStatus={correct ? 'correct' : 'incorrect'} />
  </View>;
}

const cue: Record<Exclude<TransferVerdict, 'correct'>, string> = {
  incomplete: 'Enter the size and both directions, then choose the second body.',
  format: 'Enter a positive size in N. Choose the direction separately.',
  'final-velocity': 'Was it at rest at the start? Use both velocity readings.',
  acceleration: 'A slope gives m/s². What turns that into newtons?',
  'velocity-change': 'A velocity change is in m/s. Find the change per second first.',
  magnitude: 'Use the slope and the mass on your diagram.',
  direction: 'Compare the two velocities. Which way did the velocity change?',
  'partner-on': 'Swap the giver and receiver. Who feels the second push?',
  'partner-direction': 'Swap the giver and receiver. What happens to the direction?',
};

function ArrowChoices({ name, value, choose }: { name: string; value?: Direction; choose: (d: Direction) => void }) {
  return <Choices<Direction> name={name} value={value} choose={choose}
    options={[[ 'west', 'West', name + ': West' ], [ 'east', 'East', name + ': East' ]]} />;
}

function ForceEntry({ d, send, invalid }: { d: TransferDraft; send: Dispatch; invalid: boolean }) {
  const { palette: p } = useTheme();
  return <View style={s.group}>
    {invalid
      ? <Body style={[s.note, { color: p.badText }]} accessibilityLiveRegion="polite">{cue.format}</Body>
      : <Prompt>{`Horizontal force on the ${d.stage}`}</Prompt>}
    <View style={s.row}>
      <View style={[s.field, { backgroundColor: p.paper, borderColor: invalid ? p.bad : p.lineStrong }]}>
        <TextInput value={d.size} onChangeText={size => send({ size })} maxLength={forceEntryLimit}
          accessibilityLabel="Force size in newtons" aria-invalid={invalid} autoComplete="off" autoCorrect={false}
          inputMode="decimal" placeholder="Size" placeholderTextColor={p.muted} returnKeyType="done"
          style={[s.input, { color: p.ink }]} />
        {!/[a-zA-Z]/.test(d.size) && <Text aria-hidden style={[s.unit, { color: p.muted }]}>N</Text>}
      </View>
      <View style={s.forceDirection}>
        <ArrowChoices name={`Force on ${d.stage}`} value={d.direction} choose={direction => send({ direction })} />
      </View>
    </View>
  </View>;
}

function PartnerEntry({ d, send }: { d: TransferDraft; send: Dispatch }) {
  const { body, support } = transferInputs[d.stage];
  return <View style={s.group}>
    <Body>{`On the ${body}: **${readNewtons(d.size)} N ${d.direction}**`}</Body>
    <Prompt>Where does its partner act?</Prompt>
    <Choices name="Partner acts on" value={d.partnerOn} choose={partnerOn => send({ partnerOn })}
      options={[[body, 'On the ' + body, 'Partner on ' + body], [support, 'On the ' + support, 'Partner on ' + support]]} />
    <ArrowChoices name="Partner direction" value={d.partnerDirection} choose={partnerDirection => send({ partnerDirection })} />
  </View>;
}

// Return a fragment of teaching blocks so Frame can paginate the working at large text sizes.
function transferWorking(input: TransferInput) {
  const { body, support, mass, v0, v1 } = input;
  const { dt, a, force } = solveTransfer(input);
  const dp = body === 'parcel' ? 2 : 1;
  const change = `${signed(v1, dp)} − (${signed(v0, dp)})`;
  return <>
    <Body>{`No slip: the ${body} shares the ${support}’s acceleration. East is positive.`}</Body>
    <MathDisplay compact expression={[[variable('a'), '=', fraction(change, fixed(dt, 1))], [`= ${fixed(a, 2)} m/s²`]]}
      spoken={`Acceleration equals ${v1} minus ${v0}, divided by ${dt} seconds, giving ${fixed(a, 2)} metres per second squared.`} />
    <View style={s.group}>
      <Body>{body === 'parcel'
        ? 'The drive acts on the tray. Only static friction pushes the parcel horizontally.'
        : 'Only static friction from the floor pushes the suitcase horizontally.'}</Body>
      <MathDisplay compact expression={[[variable('F'), `= ${fixed(mass, 1)} × (${fixed(a, 2)})`], [`= ${fixed(force.n, 1)} N`]]}
        spoken={`Force equals ${mass} times ${fixed(a, 2)}, giving ${fixed(force.n, 1)} newtons.`} />
    </View>
    <Body>{`The ${support} pushes the ${body} west. The equal eastward push acts on the ${support}, so it cannot cancel the force on the ${body}.`}</Body>
    <Body>{body === 'parcel'
      ? 'Without friction, the parcel would keep its old velocity and slip on the tray. Static friction prevents that slip.'
      : 'The parcel moved west. The suitcase moves east but slows down. Both velocities change towards the west.'}</Body>
  </>;
}

function CartWorking({ input, boundary }: { input: CartInput; boundary: CartBoundary }) {
  const { rear, front, mass, handN } = input;
  const { totalMass, contactN, a, netN } = solveCarts(input, boundary);
  const n = (value: number) => fixed(value, 2);
  if (boundary === 'A+B') return <MathDisplay compact
    expression={[[variable('a'), '=', fraction(n(handN), n(totalMass))], [`= ${n(a)} m/s²`]]}
    spoken={`Only the hand pushes across the combined outline: ${handN} newtons divided by ${totalMass} kilograms gives ${a} metres per second squared.`} />;
  if (boundary === front) return <MathDisplay compact
    expression={[[`${n(mass[front])} × ${n(a)}`], [`= ${n(contactN)} N`]]}
    spoken={`${rear} on ${front}: ${mass[front]} kilograms times ${a} metres per second squared gives ${n(contactN)} newtons.`} />;
  return <MathDisplay compact
    expression={[[`${n(handN)} − ${n(contactN)}`], [`= ${n(netN)} N`]]}
    spoken={`Net on ${rear}: ${handN} newtons minus ${n(contactN)} newtons gives ${n(netN)} newtons.`} />;
}

function cartOptions(first: boolean, input: CartInput): Option<CartChoice>[] {
  return first
    ? [['hand', 'The hand'], ['rear', 'Cart ' + input.rear], ['track', 'The track']]
    : [
      ['previous', fixed(solveCarts(cartInputs(), 'B').contactN, 2) + ' N'],
      ['front', fixed(solveCarts(input, input.front).contactN, 2) + ' N'],
      ['hand', fixed(input.handN, 2) + ' N'],
    ];
}

function CartPrediction({ d, send, input, screen }: {
  d: CartDraft; send: Dispatch; input: CartInput; screen: ChallengeScreen;
}) {
  const first = d.stage === 'predict';
  return <View style={s.group}>
    <Prompt>{first ? screen.prompt : 'Now A is in front'}</Prompt>
    <Body>{first ? 'The carts touch. Ignore air. What pushes B to the right?' : 'Same hand force. How hard does B push A?'}</Body>
    <Choices name={first ? 'What pushes B?' : 'Push on A'} value={d.choice}
      options={cartOptions(first, input)} choose={choice => send({ choice })} />
  </View>;
}

function cartFeedback(d: CartDraft, input: CartInput, screen: ChallengeScreen) {
  const { front, rear } = input;
  if (contactResult(d) !== 'correct') {
    if (d.choice === 'track') return 'A smooth, level track pushes straight up.';
    if (d.stage === 'predict') return screen.hint;
    return d.choice === 'previous' ? 'Which mass is in front now?' : 'Does only A accelerate?';
  }
  if (d.boundary === 'A+B') return 'The two contact forces cancel in this sum only.';
  if (d.boundary === rear) return `${front} pushes ${rear} back. The hand pushes harder.`;
  return d.stage === 'predict'
    ? 'A pushes B. Tap A to see where B pushes back.'
    : 'Same acceleration. Heavier A needs more force.';
}

function CartPage({ d, send, finish, screen }: Navigation & { d: CartDraft; screen: ChallengeScreen }) {
  const [editing, setEditing] = useState(false);
  const first = d.stage === 'predict';
  const input = cartInputs(first ? 'A' : 'B');
  const right = contactResult(d) === 'correct';
  const reveal = d.view === 'why';
  const inspect = right || reveal;
  const review = d.view === 'checked';
  const action = reveal ? 'back' : right ? first ? 'swap' : 'parcel' : review ? 'edit' : 'check';
  const label = reveal ? 'Back to answer' : right ? first ? 'Swap carts' : 'Try the parcel' : review ? 'Edit answer' : 'Check';
  const press = () => { setEditing(action === 'edit'); send(action); };
  const question = d.view === 'question' && <CartPrediction input={input} d={d} send={send} screen={screen} />;
  const choice = cartOptions(first, input).find(option => option[0] === d.choice);
  return <Frame key={d.view} stillContent startAtEnd={editing} footer={review ? null
    : <Action label={label} press={press} disabled={!inspect && !d.choice} guardTap={editing} />}
    answerFooter={review ? <ContactVerdict correct={right} cue={cartFeedback(d, input, screen)} label={label}
      press={press} why={() => send('why')} /> : null}>
    {inspect ? <ContactCartsFigure input={input} boundary={d.boundary} solution={solveCarts(input, d.boundary)}
      onBoundary={boundary => send({ boundary })} /> : <ContactCartsFigure input={input} />}
    {!editing && question}
    {review && !right && choice && <Body style={s.note}>{'You chose: ' + choice[1]}</Body>}
    {review && right && <CartWorking input={input} boundary={d.boundary} />}
    {reveal && <>
      <CartWorking input={input} boundary={d.boundary} />
      <Body>{first
        ? 'Only A touches B from the left. To find their acceleration, select A+B.'
        : 'The hand force and total mass stay the same. With A in front, the same acceleration needs a larger contact force.'}</Body>
      <Body>{screen.solution}</Body>
    </>}
    <View style={s.links}>
      {action !== 'parcel' && <Link label="Try the parcel" press={() => send('parcel')} />}
      <Link label="Skip challenge" press={finish} />
    </View>
    {editing && question}
  </Frame>;
}

function transferFeedback(d: TransferDraft, verdict: TransferVerdict) {
  if (verdict !== 'correct') return cue[verdict];
  const n = Math.abs(solveTransfer(transferInputs[d.stage]).force.n);
  const exact = Math.abs(readNewtons(d.size)! - n) < 1e-9;
  return (exact ? '' : 'Within 0.001 N. ') + (d.stage === 'parcel'
    ? 'The return push acts on the tray, not on the parcel.'
    : 'The suitcase moves east but slows down. The floor pushes it west.');
}

function TransportPage({ d, send, finish }: Navigation & { d: TransferDraft }) {
  const [invalid, setInvalid] = useState(false);
  const [editing, setEditing] = useState(false);
  const input = transferInputs[d.stage];
  const reveal = d.view === 'why';
  const verdict = d.view === 'checked' ? assessTransfer(input, arrows(d)) : undefined;
  const right = verdict === 'correct';
  const label = d.view === 'force' ? 'Choose partner' : d.view === 'pair' ? 'Check both'
    : reveal ? 'Back to answer' : right ? 'Finish challenge' : 'Edit answer';
  const disabled = d.view === 'force' ? !d.size.trim() || !d.direction
    : d.view === 'pair' && (!d.partnerOn || !d.partnerDirection);
  function press() {
    if (d.view === 'force') {
      if (readNewtons(d.size) === undefined) setInvalid(true);
      else { setEditing(false); send('pair'); }
    } else if (d.view === 'pair') { setEditing(false); send('check'); }
    else if (reveal) send('back');
    else if (right) finish();
    else { setEditing(true); send('edit'); }
  }

  const readyPair = d.view === 'pair' && !!d.partnerOn && !!d.partnerDirection;
  const entry = d.view === 'force' ? <>
      <Body>{d.stage === 'parcel'
        ? 'Only the base touches the level tray. No slipping. Ignore air drag.'
        : 'Only the base touches the level carriage floor. No slipping. Ignore air drag.'}</Body>
      <ForceEntry d={d} invalid={invalid} send={action => { setInvalid(false); send(action); }} />
    </> : d.view === 'pair' ? <PartnerEntry d={d} send={send} /> : null;

  return <Frame key={d.view} stillContent startAtEnd={editing} footer={verdict ? null : <Action label={label} press={press} disabled={disabled} resultStatus={invalid ? 'invalid' : undefined} guardTap={readyPair || editing} />}
    answerFooter={verdict ? <ContactVerdict correct={right} cue={transferFeedback(d, verdict)} label={label}
      press={press} why={() => send('why')} /> : null}>
    {right || reveal ? <ParcelContactFigure input={input} mode="solution" solution={solveTransfer(input)} />
      : verdict ? <ParcelContactFigure input={input} mode="attempt" answer={arrows(d)} />
      : <ParcelContactFigure input={input} mode="question" />}
    {!editing && entry}
    {verdict && !right && <Body style={s.note}>{`You entered ${readNewtons(d.size)} N.`}</Body>}
    {right && <Body style={s.note}>Your lesson mark is unchanged.</Body>}
    {reveal && transferWorking(input)}
    <View style={s.links}>
      {d.view === 'pair' && <Link label="Edit force" press={() => send('force')} />}
      {(right || reveal) && d.stage === 'parcel' && <Link label="Try the suitcase" press={() => send('suitcase')} />}
      {!right && <Link label="Skip challenge" press={finish} />}
    </View>
    {editing && entry}
  </Frame>;
}

type Props = {
  screen: ChallengeScreen; saved?: string; onDraft: (value: string) => void; onNext: () => void;
};

export function ContactPairChallenge({ screen, saved, onDraft, onNext }: Props) {
  const [draft, setDraft] = useState(() => parseContactDraft(saved));
  const latest = useRef(draft);
  const leaving = useRef(false);

  function finish() {
    if (leaving.current) return;
    leaving.current = true;
    onNext();
  }

  function send(action: ContactAction) {
    if (leaving.current) return;
    const next = applyContact(latest.current, action);
    if (next === latest.current) return;
    latest.current = next;
    setDraft(next);
    onDraft(JSON.stringify({ v: 1, ...next }));
    if (action === 'check') {
      if (contactResult(next) === 'correct') feedback.right();
      else feedback.wrong();
    } else if (action === 'why') feedback.reveal();
    else if (typeof action === 'object' && !('size' in action)) feedback.pick();
  }
  return 'boundary' in draft
    ? <CartPage key={draft.stage} d={draft} screen={screen} send={send} finish={finish} />
    : <TransportPage key={draft.stage} d={draft} send={send} finish={finish} />;
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  forceDirection: { flexGrow: 1, flexBasis: 170 },
  option: { flexGrow: 1, flexBasis: 78, minWidth: touch, minHeight: touch, alignItems: 'center',
    justifyContent: 'center', borderRadius: radius.s, paddingVertical: 6, paddingHorizontal: 2 },
  optionLabel: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  underline: { position: 'absolute', bottom: 4, height: 3, width: 18, borderRadius: 2 },
  field: { flexGrow: 1, flexBasis: 104, minHeight: touch, flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderRadius: radius.s },
  input: { flex: 1, minWidth: touch, minHeight: touch, paddingHorizontal: 9, fontFamily: font.mono, fontSize: 17 },
  unit: { fontFamily: font.bodyMedium, fontSize: 16, paddingRight: 10 },
  group: { gap: 8 },
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  link: { justifyContent: 'center', minHeight: touch, minWidth: touch, maxWidth: '100%' },
  linkText: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, textDecorationLine: 'underline' },
  note: { fontSize: 16, lineHeight: 22 },
  response: { borderWidth: 1, borderRadius: radius.m, gap: 5, paddingHorizontal: 10, paddingVertical: 6 },
  responseHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  responseTitle: { flexDirection: 'row', alignItems: 'center', gap: 7, flexShrink: 1, minWidth: 0 },
  mark: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  smallMark: { width: 24, height: 24 },
  verdictTitle: { fontFamily: font.displaySemi, fontSize: 21, lineHeight: 25, flexShrink: 1 },
  responseText: { fontSize: 16, lineHeight: 22 },
  why: { minHeight: touch, minWidth: touch, justifyContent: 'center', alignItems: 'center', borderRadius: radius.pill, paddingHorizontal: 10 },
  smallWhy: { paddingHorizontal: 6 },
  whyText: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23 },
});
