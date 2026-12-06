# Feedback after Check

## Problem reproduced

On integrated build `427d130` with sound, haptics and motion off, the 320 × 680 Workout fitted-gradient item accepted 9.8 m/s². However, the Continue button stayed visible while the result sat at y649–672 and the explanation started at y680, both clipped by the question pane ending at y598. The Position check showed “Correct!”, but its reason was hidden entirely behind Why? Normal reaction went directly from choosing the right equation to empty substitution boxes with no textual confirmation. Incorrect equation choices already had useful authored hints; this is not a rationale to replace those.

## What changes

- The checked result and one authored physics reason or retry cue are available without another tap. The learner's entry, prompt and relevant figure remain in the question. Longer working is expandable, and the next action is deliberate. Scored responses put this feedback with the sticky Continue, so it remains visible at narrow heights.
- A guided incorrect response can get an input-format cue or the authored physical hint, with no numerical reveal. A final incorrect response shows the reference value and unit once, at the requested precision where specified. The display is not a scoring rule: the current catalogue is tested against the existing numeric grader.
- Selecting a correct equation now confirms that exact action while keeping the new substitution boxes blank. A choice inside a multipart exam still keeps working optional to avoid giving away a later part. Self-marked writing stays neutral; no automatic judgment of the learner's explanation.
- No changes to outcomes, grades, question IDs, assessment limits, saved progress, or authoring order. This does not claim that feedback for unrelated custom interactions is now audited.

## Why this shape

The [EEF's 16–19 feedback guidance](https://educationendowmentfoundation.org.uk/16-19/developing-independent-learners/feedback) recommends task-specific feedback and a chance to act on it rather than broad praise. The [IES practice guide](https://ies.ed.gov/ncee/wwc/PracticeGuide/1) recommends joining graphic and verbal explanations. These support exposing one specific reason while keeping learner evidence and the next action nearby; they do not establish an effect for this application.

## Verification

- Exported web, real Chromium mobile viewport 320 × 680 dark/reduced and 390 × 844 light, sound and haptics off. The intended keyboard path works. At 320, the fitted-gradient verdict now occupies y443–468 and its authored reason y473–539. At 320, the runway result, 2.38 m, and first reasoning step are visible; expanded working leaves Continue usable. Its outcome and answer survive reload.
- Independent checks also covered right and incorrect choice, correct equation with values still blank, neutral written self-mark, honest partial exam marks, and the normal practice review scoreboard. The 390px guided unit correction gave “Correct on retry” and recorded assisted, not independent. There was no page advance until Continue. Existing direct static navigation hydration warning, where observed, was excluded from the new-error check; a native iOS screen reader was not tested.
