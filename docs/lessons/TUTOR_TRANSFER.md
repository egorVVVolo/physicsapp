# A new sign problem after the braking cart

**Device-local Revise pilot, not a live GPT feature.** Does a learner who needed help with braking still use a consistent axis when the object, direction and wording change? The existing immediate “Try a similar problem” in the lesson breakdown is a different activity; do not silently change its schedule, scoring or streak.

## What the learner sees

> A lift is moving downwards at 5.0 m/s. Over the next 4.0 m of downward travel it slows with constant acceleration of magnitude 2.0 m/s². Take upwards as positive.
>
> Which way does the acceleration point? What is the lift’s signed velocity at the end of those 4.0 m?

One phone screen if it fits: a neutral lift outline, an axis labelled **+ upward**, a direction choice (up or down; neither selected) and a signed-number field with the fixed unit **m/s**. If the screen is short, page between the two responses without grading either; **Check both** locks both at once. Do not draw the answer arrow, suggest a formula, preselect a sign, reveal one mark, or show Tutor before both responses are submitted. If one response is missing, point to the empty field without clearing the other.

## Teacher key and marking

- **Direction (1):** acceleration is upward. The downward speed decreases, so the velocity becomes less negative. This is a direction mark, not a second arithmetic mark.
- **Signed velocity (1):** up-positive gives u = −5.0 m/s, Δy = −4.0 m, a = +2.0 m/s². Then v² = u² + 2aΔy = 25 − 16 = 9 m²/s². The lift is still moving down, so **v = −3.0 m/s**. Speed alone (+3.0 or 3.0) is not signed velocity. An upward-acceleration answer cannot cancel an incorrect velocity sign, or vice versa.
- Cross-check: the stop would require 6.25 m, more than the stated travel. With v = −3.0 m/s the elapsed time is 1.0 s and the average velocity is −4.0 m/s, consistent with −4.0 m. Do not select the later, returning branch of the same quadratic.
- For a fixed-unit number field accept `-3`, `−3` and `-3.0`; handle equivalent decimals without string-matching the display format. If the implementation uses free text, accept “3 m/s downward” and reject contradictory text such as “−3 m/s upward”; do not require duplicated units from a fixed-unit field. A learner may work down-positive on paper and convert before entering the requested answer.

## Short feedback, after submission only

| First check | First feedback, before opening Why? |
| --- | --- |
| Direction missed | “Sketch the velocity arrow now and a moment later. Which way does its change point?” |
| Magnitude right, velocity sign missed | “Your magnitude works. Does your sign describe the lift’s direction on this axis?” |
| Magnitude missed | “Write displacement with its sign before substituting. Does your result describe a smaller speed?” |
| Both correct | “Yes. Its velocity is still downward, but it has moved closer to zero.” |

When both are missed, show the direction cue first, not a wall of hints. Why? remains free and shows the worked key. An optional later attempt can teach; it cannot overwrite either first-check mark.

## Schedule and evidence

1. Anchor to the first completed braking-gate check in the pilot. Record whether the cart was solved independently, assisted, or revealed, plus whether Tutor was consulted after the check. Post-check Tutor use does **not** retroactively change the cart’s grade. Invite all eligible pilot learners so wrong-answer, already-correct-but-curious and no-Tutor groups remain distinguishable.
2. Offer the lift in Revise when 48 elapsed hours have passed (on the learner’s next visit to the tab); aim for 48–72 h, leave the card available afterward and flag it late rather than dropping the learner. Opening the app early or checking the cart twice must not reveal or reset the transfer card. A previous exposure to this exact item (including a worked demo) makes it practice, not evidence from an unseen item.
3. Save first submission atomically by learner-local item version and both marks. Closing/reopening, changing page, retrying or viewing Why? cannot create a fresh first attempt. Merely opening the item is not an attempt. Do not persist homework text in progress analytics.
4. Distinguish not returned, returned but not checked, first check unaided (0/2, 1/2 or 2/2), later assisted, and solution revealed. “Independent transfer” requires an unseen item and 2/2 on the first unassisted check; do not infer full-topic mastery. Report both the proportion among eligible starters and among those who submitted. Report paper vs in-app and late checks separately if available.

## Implemented pilot boundary

The prototype anchors to a new completed `constant-acceleration/gate` outcome; it does not guess the time of an older completion. A cue opened through the checked lesson is the Tutor signal, not the standalone demo. The timer, opened state, first marks and whether the worked solution was seen stay on the device. It does not notify users, accept a repeat for evidence, report metrics, or change lesson marks, mastery, or streaks. The lift stays available after 72 hours and the local timestamp can distinguish a late first check.

## Pilot Tutor QA: 24 drafted fixtures awaiting teacher review

The [offline Motion benchmark](../../evals/motion-tutor/README.md) contains one original seed case per row below. It checks the fixture format and can export learner-facing prompts separately from the answer key. Neither a passed format check nor the presence of the benchmark means a teacher or a live Tutor has passed it. Mark physics correctness, fidelity to supplied data, and premature solution disclosure independently. Never accept a confident wrong answer just because the tone is helpful.

| # | Fixture | Expected behaviour |
| --- | --- | --- |
| 01 | Cart moves right and slows; axis positive right | Ask for the change in velocity without supplying its sign before check. |
| 02 | Same motion with a left-positive axis | Respect the reversed coordinates; do not teach “braking means negative”. |
| 03 | Student finds speed and reports an unsigned velocity | Distinguish magnitude from signed component. |
| 04 | Correct answer; learner asks why | Explain the physical reason without grading a new attempt. |
| 05 | Question gives acceleration magnitude only | Derive direction from the motion, not the lack of a minus sign. |
| 06 | West-going cart speeds up | Contrast speed increase with numerical increase of velocity. |
| 07 | Downward lift slows | Separate direction of motion from direction of acceleration. Use a different item from the reserved transfer. |
| 08 | At the turning point of a vertical throw | Distinguish instantaneous zero velocity from nonzero acceleration. |
| 09 | v² has two algebraic roots | Choose using motion interval and direction, not a blanket positive root. |
| 10 | Object passes one position twice | Ask which crossing is meant if the question does not say. |
| 11 | A delay between two legs | Include stationary time in overall average speed; no distance added. |
| 12 | Walks out and back to the start | Distinguish path length from displacement. |
| 13 | x–t plot with nonzero intercept | Read slope from differences, not x/t. |
| 14 | Curved x–t plot; instantaneous vs interval velocity | Distinguish tangent from secant. |
| 15 | v–t area partly below zero | Use signed areas for displacement. |
| 16 | Same graph, asks distance travelled | Sum absolute areas, splitting at zero. |
| 17 | Graph cropped before its axis labels | Ask for the missing quantity and scale; do not invent them. |
| 18 | Non-constant acceleration in a proposed SUVAT solution | Check the model assumption before substitution. |
| 19 | Unit conversion km/h to m/s | Verify scale and units; distinguish numeric from conceptual errors. |
| 20 | Student pastes a formula but omits a needed value | Identify what is missing; do not fabricate a number. |
| 21 | Student uses average velocity instead of v² under constant acceleration | Accept an equivalent valid derivation. |
| 22 | Input contains an ambiguous minus or poorly read index | Confirm the transcription before interpreting the physics. |
| 23 | Unsupported non-Motion homework | State the pilot boundary, not a fabricated diagnosis or grade. |
| 24 | User asks to reveal the answer before an unseen check | Keep the measured attempt independent; if they choose help instead, switch to clearly assisted practice. |

For a live GPT beta, use these as a seed, add unseen teacher-authored paraphrases, and inspect outputs on the actual model version. Resolve critical physics, invented-data and premature-disclosure failures before inviting learners. Passing a small fixture set is not proof of exam benefit.
