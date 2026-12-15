# A calculation should not hide the physics

A short question should normally work in the learner’s head. If the task is choosing an axis, give both candidate trig factors. If it is reading real data, keep the data. A tool should help carry out a calculation, not pick the model, sign, units or significant figures.

This is consistent with the [Pearson WPH11 Unit 1 specification, Issue 3, p. 15](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Physics/2018/Specification%20and%20Sample%20Assessment/9781446957783_IAL_Physics_Iss3.pdf#page=19), which allows calculators. The [examiner report, p. 21](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Physics/2018/Exam-materials/wph11-01-pef-20230302.pdf#page=21) illustrates why intermediate rounding matters. The small in-lesson pad is for the arithmetic here, not a simulator of every function of an exam calculator.

## Five new scratchpad cases

| Lesson / check | Independent cross-check | Decision left to the learner |
| --- | --- | --- |
| Constant acceleration / westbound gate | −√(100 − 44) ≈ −7.5 m/s | direction of the root |
| Measuring g / fit | 2(0.784 − 0.196)/(0.16 − 0.04) = 9.8 m/s² | relationship between gradient and g |
| One clock / tray | √(2(0.800 − 0.250)/9.81) ≈ 0.3348589 s; × 2.40 ≈ 0.8036613 m | which height to use, then shared time |
| Workout / clearance | 25 − 9.81 × 2²/2 − 3 = 2.38 m | height remaining vs gap above wall |
| Workout / raw drop table | squared times: 0.0625, 0.1225, 0.2025, 0.3025 s²; twice the fitted slope ≈ 9.8 m/s² | plot all four on graph paper and draw a fit |

The scratchpad keeps its own expression only within the current question. Reopen it to continue with **Ans**. A rounded display does not replace the stored numerical result. There is no copy-to-answer action for these five cases. Checking and grading still belong to the lesson. The pre-existing Average speed photograph keeps its explicit **Use result** action. The braking workbench still asks for a formula.

## What stays light

- The glider, beacon, crate and sled show both sine and cosine at the relevant angle. Reversing the sign or choosing the wrong component is still a physics error. The two already-squared drop readings stay together: 0.980/0.20 is 4.9.
- A resumed water-level estimate must contain both extra volumes at the slider, not depend on having just read a previous page. The level falls by (780 − 100) cm³ / 500 cm² = 1.36 cm. The learner sets an estimate, not a typed exact value.
- Use paper, ruler and protractor for a scale drawing. The optional gate log, falling-sphere trace and wire loop name the relevant aid. An apparatus reading and a formula builder do not need another keypad.
- Show references at render time. Do not edit authored identifiers, raw prompts used as review fingerprints, answer keys, tolerances or saved attempts.

## Regression route

Run `npm run check`, then serve a local Expo web export. With Playwright and Chromium available:

```sh
node scripts/qa/measurement-scratch.cjs http://127.0.0.1:8422/
node scripts/qa/workout-task-pages.mjs http://127.0.0.1:8422/
node scripts/qa/motion-number-feedback.mjs http://127.0.0.1:8422/ workout
```

The first suite resumes disposable checkpoints at 320×568 and 390×844, checks the tool, real answer, grade and reload, and guards both negative controls. At 320 the tray readings must share their second page with the calculator. An earlier heading placement split these into three pages. For keyboard access try Tab, Shift+Tab, typing a calculation, Enter and Escape. Focus returns to the trigger. Also inspect large text, reduced motion, review, wrong units, malformed input, partial credit and a restored answer. A browser pass is not a physical-device test.
