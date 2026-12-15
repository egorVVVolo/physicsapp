# A useful finish, not a detour

The final screen answers two different questions: **What happened in the experiment?** and **How did I do?** For example, in Average speed both carts went 36 m. A took 8 s, B took 9 s. The score underneath comes from the learner's own final questions, not from making a prediction or seeing the animation.

## Reading the result

- A lesson-specific headline and observation reconnect all 28 current lessons with a trial they actually show. The short evidence is independent of the last slider setting, the learner's guess and the score. The source and arithmetic checks live together under `src/content/recall`.
- One tap takes the learner to the next lesson, a newly completed level, the Motion map after Workout, or the map after the last lesson. Replay re-reads the current draft. It never clears another tab's newer attempt. A brief touch guard protects the new actions from the second half of a double tap on Continue or Skip. The explanation appears immediately.
- **View results** opens the full breakdown. The close button returns to the same result from any page. The prediction, examples of mistakes and saved rating belong to this attempt. All 18 post-Motion solved diagrams are available in full. The older generic Motion figures sometimes describe other trials, so the review uses the principle and Notebook formula there instead.
- The stamp and the mark total answer different questions. For the stamp, a three-part card has three results. Only a strict majority of revealed final parts earns “Answers shown”. In *What a velocity graph tells you*, missing the first two parts but doing all three greenhouse parts independently gives **4/6 marks** and **With some help**. Reversing which parts were shown can give **2/6** and **Answers shown**. Partial credit is retained. The whole-lesson ribbon includes earlier work; it is not another score out of six.
- Written explanations are self-assessed. The receipt and checked Practice summary say so; a blank that has merely been compared does not count. The four paired numerical checks are marked from numbers, not from the student's opinion.
- Enlarged type may split an observation and the score into two views. The switch is reversible and the footer stays put. Returning from the breakdown does not trigger a second award. Neither the new text nor opening the details adds marks, a review record or a streak day.

## Regression route

Use a local Expo web export and disposable browser profiles. Set `PLAYWRIGHT_MODULE` and `PLAYWRIGHT_CHROMIUM` if necessary.

```sh
node scripts/qa/lesson-payoff.cjs http://127.0.0.1:8422
node scripts/qa/motion-results.mjs http://127.0.0.1:8422
node scripts/qa/breakdown-stats.mjs http://127.0.0.1:8422
node scripts/qa/first-lesson-from-home.cjs http://127.0.0.1:8422
node scripts/qa/micrometer-lab.mjs http://127.0.0.1:8422
node scripts/qa/storage-recovery.cjs http://127.0.0.1:8422
```

The first script resumes seeded last checkpoints at 320×568 (some answers revealed) and 390×844 (independent answers). It verifies text, score, visible actions, unchanged marks and outcomes, double taps, onward routing and replay against a real newer draft. This is different from the from-Home script, which actually plays the first lesson, including a mistake, a retry, an explanation and the optional challenge.

Before release, also check wrong and partial attempts, old saves, a fault while recording a result, a replay with a read failure, a rating of an older run while a second tab completes a new one, ending a level for the first time, and high text settings. Test the final export in both themes and with reduced motion. A browser check or native bundle does not replace a physical device run or establish how much learners remember.
