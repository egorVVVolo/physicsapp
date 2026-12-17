// Worked example: the steps of a solution appear one at a time; a phone can revisit each line without scrolling.
// A step's maths sits on its own line. Optionally the learner picks the final line themselves
// (not counted, like a predict: once picked the right line is shown). Then Continue.
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { WorkedScreen } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { shuffled } from '@/session/shuffle';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { Rise } from '@/ui/motion';
import { MainButton, Mark, OptionCard, OptionList, type CardState } from '@/ui/parts';
import { Frame } from '../Frame';
import { Prompt, Title } from '../text';
import { ReadingNav, useReadingPages } from './ReadingNav';

export function WorkedView({ screen, figN, onNext }: { screen: WorkedScreen; figN: number; onNext: () => void }) {
  const { palette: p } = useTheme();
  const paged = useReadingPages();
  const [part, setPart] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const options = useMemo(() => (screen.last ? shuffled(screen.last.options, screen.id) : []), [screen]);
  const lastStep = Math.max(0, screen.steps.length - 1);
  // On a phone the independent final line is its own page, not a stack of old workings above choices.
  const finalPart = lastStep + (paged && screen.last ? 1 : 0);
  const current = Math.min(part, finalPart);
  const asking = !!screen.last && current === finalPart;
  const from = paged ? current : 0;
  const shownSteps = screen.steps.slice(from, current + 1);
  const right = screen.last?.options.find((o) => o.correct);

  const stateOf = (id: string): CardState => {
    if (!pick) return 'idle';
    if (id === right?.id) return 'right';
    return id === pick ? 'wrong' : 'dim';
  };

  const button = current < finalPart
    ? { label: 'Next step', onPress: () => setPart(current + 1), disabled: false }
    : { label: 'Continue', onPress: onNext, disabled: asking && !pick };

  return (
    <Frame fig={screen.fig && <Sheet fig={screen.fig} n={figN} />} footer={
      <ReadingNav back={paged && current > 0 ? () => setPart(current - 1) : undefined}>
        <MainButton label={button.label} onPress={button.onPress} disabled={button.disabled}
          resultStatus={asking && pick && right ? pick === right.id ? 'correct' : 'incorrect' : undefined} />
      </ReadingNav>} follow={paged ? undefined : current + (pick ? 1 : 0)} scrollToTop={paged ? current : undefined}>
      {!asking && <Title>{screen.title}</Title>}
      {shownSteps.length > 0 && <View style={[styles.page, { borderColor: p.paperLine, backgroundColor: p.paper }]}>
        {shownSteps.map((s, i) => (
          <Rise key={from + i}>
            <View style={styles.step} accessible accessibilityLabel={`Step ${from + i + 1}: ${s.text}${s.math ? ` ${s.math}` : ''}`}>
              <Text style={[styles.no, { color: p.faint }]}>{from + i + 1}</Text>
              <View style={styles.stepBody}>
                <Text style={[styles.text, { color: p.ink }]}>
                  {s.text}
                </Text>
                {s.math && (
                  <Text style={[styles.math, { color: p.ink }]}>
                    {s.math}
                  </Text>
                )}
              </View>
            </View>
          </Rise>
        ))}
      </View>}
      {asking && screen.last && (
        <>
          <Prompt>{screen.last.prompt}</Prompt>

          <OptionList>
            {options.map((o) => (
              <OptionCard
                key={o.id}
                label={o.label}
                state={stateOf(o.id)} checked={pick === o.id}
                disabled={!!pick}
                onPress={() => {
                  feedback.pick();
                  setPick(o.id);
                }}
              />
            ))}
          </OptionList>
          {pick && (
            <View style={styles.inline}>
              <Mark kind={pick === right?.id ? 'ok' : 'bad'} color={pick === right?.id ? p.ok : p.bad} size={18} />
              <Text accessibilityLiveRegion="polite" style={[styles.inlineText, { color: pick === right?.id ? p.okText : p.badText }]}>
                {pick === right?.id ? 'That is the line.' : `The line is: ${right?.label}`}
              </Text>
            </View>
          )}
        </>
      )}
    </Frame>
  );
}

const styles = StyleSheet.create({
  page: { borderWidth: 1, borderRadius: radius.m, paddingHorizontal: 12, paddingVertical: 14, gap: 16 },
  step: { flexDirection: 'row', gap: 12 },
  no: { fontFamily: font.mono, fontSize: 16, width: 20, textAlign: 'right', paddingTop: 3 },
  stepBody: { flex: 1, gap: 6 },
  text: { fontFamily: font.body, fontSize: 18, lineHeight: 26 },
  math: { fontFamily: font.displaySemi, fontSize: 23, lineHeight: 30 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inlineText: { fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 24, flex: 1 },
});
