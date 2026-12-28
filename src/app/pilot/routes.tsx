import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FirstFlight } from '@/home/FirstFlight';
import { TourWelcome } from '@/home/TourWelcome';
import type { FlightPrediction } from '@/session/first-flight';
import { router, useLocalSearchParams } from 'expo-router';
import { extensions } from '@/content/route-extension';
import { blocks } from '@/content/route-lab';
import { lessonStartHref } from '@/content/lesson-routes';
import { Experiment } from '@/lesson/routes/Experiment';
import {
  advance,
  another,
  problem,
  move,
  current,
  history,
  initial,
  modes,
  parseNumber,
  probes,
  ready,
  recommendation,
  restore,
  submit,
  type Book,
  type Run,
} from '@/session/route-lab';
import { loadLab, saveLab } from '@/session/storage';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';

const flag = process.env.EXPO_PUBLIC_ROUTE_LAB;
const available = blocks.slice(0, flag === 'all' ? 28 : 3);
export default function Routes() {
  const { entry } = useLocalSearchParams<{ entry?: string }>();
  const [stage, setStage] = useState(entry);
  const [prediction, predict] = useState<FlightPrediction | null>(null);
  if (flag === 'pilot' || flag === 'all') {
    if (stage === 'welcome')
      return (
        <TourWelcome
          onStart={() => router.replace('/')}
          onSkip={() => router.replace('/')}
          onExperiment={() => setStage('experiment')}
        />
      );
    if (stage === 'experiment')
      return (
        <FirstFlight
          prediction={prediction}
          onPredict={predict}
          onSkip={() => router.replace('/')}
          onStart={() => router.push(lessonStartHref('average-speed', 'lesson'))}
        />
      );
  }
  return <Practice />;
}
function Practice() {
  const { palette: p } = useTheme();
  const [book, setBook] = useState<Book>();
  const [failed, fail] = useState(false);
  const [settings, edit] = useState(false);
  const last = useRef<string | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const b = available.find((x) => x.id === book?.active);
  const r = (b && book?.runs[b.id]) || initial();
  const enabled = flag === 'pilot' || flag === 'all';
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    loadLab()
      .then((raw) => {
        if (live) {
          last.current = raw;
          setBook(restore(raw));
        }
      })
      .catch(() => fail(true));
    return () => {
      live = false;
    };
  }, [enabled]);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [b?.id, r.page, r.feedback, r.help, settings]);
  function save(next: Book) {
    const previous = last.current;
    const raw = JSON.stringify(next);
    last.current = raw;
    setBook(next);
    void saveLab(previous, raw).catch(() => fail(true));
  }
  function update(next: Run) {
    if (b && book) save({ ...book, runs: { ...book.runs, [b.id]: next } });
  }
  const line = (copy: string) => <Text style={{ fontFamily: font.body, fontSize: 19, color: p.ink }}>{copy}</Text>;
  const heading = (copy: string) => (
    <Text accessibilityRole="header" style={{ fontFamily: font.display, fontSize: 30, color: p.ink }}>
      {copy}
    </Text>
  );
  const link = (copy: string, action: () => void, selected = false) => (
    <Pressable
      key={copy}
      accessibilityRole="button"
      onPress={action}
      style={({ pressed }) => ({
        minHeight: 48,
        justifyContent: 'center',
        borderBottomWidth: 1,
        borderColor: p.line,
        opacity: pressed ? 0.65 : 1,
        paddingVertical: 9,
      })}
    >
      <Text style={{ color: p.forceText, fontFamily: font.bodySemi, fontSize: 17 }}>
        {selected ? '✓ ' : ''}
        {copy}
      </Text>
    </Pressable>
  );
  const home = () => router.replace('/');
  const frame = (body: ReactNode) => (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.page }}>
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          maxWidth: 540,
          width: '100%',
          alignSelf: 'center',
          padding: 22,
          gap: 16,
          paddingBottom: 60,
        }}
      >
        {body}
      </ScrollView>
    </SafeAreaView>
  );
  if (!enabled || failed || !book)
    return frame(
      <>
        {line(
          !enabled
            ? 'Practice pilot is off.'
            : failed
              ? 'Could not save or read practice. Reopen to check your last saved step.'
              : 'Opening practice…',
        )}
        {link('Home', home)}
      </>,
    );
  if (settings)
    return frame(
      <>
        {heading('Practice preferences')}
        {line('What brings you here?')}
        {['Understand the idea', 'Check my method', 'Not sure yet'].map((goal) =>
          link(goal, () => save({ ...book, goal }), goal === book.goal),
        )}
        {line('How much time do you have?')}
        {['A few minutes', 'Ten minutes', 'No time limit yet'].map((budget) =>
          link(budget, () => save({ ...book, budget }), budget === book.budget),
        )}
        {line('These choices only guide suggestions. Your answers stay in place.')}
        <MainButton label="Return" onPress={() => edit(false)} />
        {link('Forget predictions', () => {
          save({
            ...book,
            runs: Object.fromEntries(
              Object.entries(book.runs).map(([id, run]) => [id, { ...run, prediction: undefined }]),
            ),
          });
          edit(false);
        })}
      </>,
    );
  const prefs = link('Practice preferences', () => edit(true));
  if (!b)
    return frame(
      <>
        {heading('Try a prediction')}
        {line('Optional practice. Your course score stays the same.')}
        {available.slice(0, 3).map(lessonLink)}
        {prefs}
        {available.slice(3).map(lessonLink)}
        {link('Home', home)}
      </>,
    );
  function lessonLink(x: (typeof blocks)[number]) {
    const run = book!.runs[x.id];
    return link(
      x.title +
        (run
          ? run.page === 'done'
            ? ready(run, Date.now())
              ? ' · New check'
              : ' · Results'
            : ' · Resume'
          : ''),
      () => save({ ...book!, active: x.id }),
    );
  }
  const [stretch, a1, a2, correct, why] = extensions[b.id];
  const task = current(r),
    tries = history(r),
    answer = tries.at(-1);
  const next = () => update(advance(r, Date.now()));
  const explain = (
    <>
      {line(b.core)}
      {r.mode !== 'Challenge' && line(b.explanation)}
      {r.mode === 'Support' && line(b.support)}
    </>
  );
  const profile =
    book.goal === 'Understand the idea'
      ? 'Support includes a breakdown.'
      : book.budget === 'A few minutes'
        ? 'Challenge leaves out the warm-up.'
        : 'Full includes an example and practice.';
  const full = link(task ? 'Open full lesson with help' : 'Open full lesson', () => {
    if (task && !r.feedback && !r.help) update({ ...r, help: b.core });
    router.push(lessonStartHref(b.id, 'lesson'));
  });
  const menu = link('All practice', () => save({ ...book, active: undefined }));
  return frame(
    <>
      {heading(b.title)}
      {r.page === 'predict' && (
        <>
          {line(b.predict)}
          <Experiment id={b.id} open={false} />
          {b.choices.map((choice, i) =>
            link(choice, () => update({ ...r, page: 'preview', prediction: { choice: i, at: Date.now() } })),
          )}
          {link('Skip prediction', () => update({ ...r, page: 'preview' }))}
        </>
      )}
      {r.page === 'preview' && (
        <>
          {line(recommendation(b, r, Date.now()))}
          {line(profile)}
          {line('Every route ends with the same independent check. Skipping practice earns no marks.')}
          {modes.map((mode) => link(mode, () => update({ ...r, page: 'observe', mode })))}
        </>
      )}
      {r.page === 'observe' && (
        <>
          {r.prediction && line('You chose “' + b.choices[r.prediction.choice] + '”.')}
          {line(b.predict)}
          <Experiment id={b.id} open />
          {line(b.choices[b.correct] + '.')}
          {explain}
          <MainButton label={r.mode === 'Challenge' ? 'Try the check' : 'Try it'} onPress={next} />
          {link('Change route', () => update({ ...r, page: 'preview' }))}
        </>
      )}
      {task &&
        (() => {
          const [prompt, unit, key, work] = problem(b, task);
          const complete = answer?.correct || tries.length >= 2;
          const input = parseNumber(r.draft);
          const retry = (help: string) => update({ ...r, help, feedback: false });
          return (
            <>
              {line(
                {
                  practice: 'Warm-up',
                  retry: 'Another example',
                  final: 'Independent check',
                  alternate: 'Fresh check',
                  later: 'A week later',
                }[task],
              )}
              {line(prompt)}
              {r.feedback && answer ? (
                <>
                  {line('Your answer was ' + answer.value + ' ' + unit + '.')}
                  {line(
                    answer.correct
                      ? answer.helped
                        ? tries.length > 1
                          ? 'Corrected with help'
                          : 'Correct with help'
                        : 'Correct on the first attempt'
                      : 'Check your reasoning',
                  )}
                  {complete ? (
                    <>
                      {!answer.correct && line(b.support)}
                      {line(work + '  →  ' + Number(key.toPrecision(12)) + ' ' + unit)}
                      <MainButton
                        label={
                          task === 'practice' && tries.some((a) => !a.correct)
                            ? 'New example'
                            : task === 'practice' || task === 'retry'
                              ? 'Next check'
                              : 'Results'
                        }
                        onPress={next}
                      />
                    </>
                  ) : (
                    <>
                      {b.id === 'momentum' ? (
                        <>
                          {line('Which step did you use?')}
                          {probes.map(([label, help]) => link(label, () => retry(help)))}
                        </>
                      ) : (
                        link('Review the method', () => retry(b.support))
                      )}
                    </>
                  )}
                </>
              ) : (
                <>
                  {r.help && line(r.help)}
                  {line('Enter a number in ' + unit + '.')}
                  <TextInput
                    value={r.draft}
                    accessibilityLabel={'Answer in ' + unit}
                    autoCorrect={false}
                    keyboardType="default"
                    maxLength={24}
                    onChangeText={(draft) => update({ ...r, draft })}
                    style={{
                      color: p.ink,
                      fontFamily: font.mono,
                      fontSize: 23,
                      minHeight: 56,
                      borderColor: p.muted,
                      borderRadius: 12,
                      borderWidth: 1,
                      padding: 12,
                    }}
                  />
                  {r.draft !== '' &&
                    input === undefined &&
                    line('Use a decimal number. Include a minus sign if needed.')}
                  <MainButton
                    label="Check"
                    disabled={input === undefined}
                    onPress={() => update(submit(b, r, Date.now()))}
                  />
                  {!r.help &&
                    link('Show full method with help', () => retry([b.core, b.explanation, b.support].join(' ')))}
                </>
              )}
            </>
          );
        })()}
      {r.page === 'done' && (
        <>
          {line('Your attempts')}
          {r.attempts.map((a, i) => (
            <View key={i}>
              {line(
                new Date(a.at).toLocaleDateString() +
                  ' · ' +
                  a.task +
                  ' · ' +
                  a.value +
                  ' ' +
                  problem(b, a.task)[1],
              )}
              {line(
                a.correct
                  ? a.helped
                    ? 'Correct with help'
                    : 'Correct independently'
                  : a.helped
                    ? 'Missed with help'
                    : 'Missed independently',
              )}
            </View>
          ))}
          {another(b, r) &&
            !ready(r, Date.now()) &&
            link('Try a different problem', () => update(move(r, 'alternate')))}
          {!r.attempts.some((a) => a.task === 'later') &&
            (ready(r, Date.now()) ? (
              <MainButton label="New check" onPress={next} />
            ) : (
              line('Come back after seven days for a new check.')
            ))}
          {!ready(r, Date.now()) && (
            <>
              {line('Optional challenge')}
              {line(stretch)}
              {r.extension === undefined ? (
                [a1, a2].map((choice, i) => link(choice, () => update({ ...r, extension: i })))
              ) : (
                <>
                  {line('You chose “' + [a1, a2][r.extension] + '”.')}
                  {line((r.extension === correct ? 'Correct. ' : 'Check your reasoning. ') + why)}
                </>
              )}
            </>
          )}
        </>
      )}
      {menu}
      {full}
      {prefs}
    </>,
  );
}
