# One related check after a missed final question

Finish a lesson and choose **View results**. A short action under the final score names the idea to try again. It is optional and ungraded. The main takeaway still has a direct next step, even after a hard lesson.

## What the learner sees

- In Average speed, five photos taken 0.5 s apart cover four time intervals. The follow-up asks for speed using different positions, not another attempt at the original mark.
- A velocity graph can test two different things. If the learner missed displacement, the new example uses signed areas. A distance miss needs both triangle areas added as positive quantities. The worked drawing appears only after the learner commits to a final choice.
- An incorrect first attempt gives a hint and a retry. The rejected answer stays visible but cannot be chosen again. A second miss shows the answer. **Why?** gives the reasoning. The class of problem can be practised again without claiming that a short choice proves mastery of a written response, a graph construction or an experiment.
- **Back to results** returns to the same breakdown. Nothing is written to the lesson, streak, review schedule or another live exercise. Reloading a direct link restarts only the ungraded question. The link carries an authored example ID, not an attempt, a score or an answer.

## Selection and compatibility

Count individual final parts, not parent cards. Of the 132 current parts in 28 lessons, 63 use an existing example. The other 69 use 63 new examples, including more specific alternatives for broadly related earlier checks. Different parts can practise the same idea. Me keeps all 54 of its existing example IDs and its own priorities.

Select one revealed part first, then an assisted part, then an older stored partial or zero mark without an outcome. Use curriculum order to break ties. Missing evidence, a full mark, a retired ID, a story mistake, or an invalid denominator cannot create an offer. The four paired numerical checks can have historical one-mark records. Use the actual finished run, never the number of items on the page or a guessed score. A perfect run keeps its ordinary breakdown.

An existing longer written Motion follow-up, if available, remains separate. It must not open or clear a checked Practice checkpoint from the same browser tab.

## Local verification

From the repository root, serve an Expo web export on a loopback port. Set `PLAYWRIGHT_MODULE` and `PLAYWRIGHT_CHROMIUM` if needed.

```sh
node scripts/qa/lesson-check.cjs http://127.0.0.1:8422 --all
node scripts/qa/lesson-payoff.cjs http://127.0.0.1:8422
node scripts/qa/motion-retry-transfer.mjs http://127.0.0.1:8422
node scripts/qa/me-quick-check.cjs http://127.0.0.1:8422
node scripts/qa/fresh-discovery.cjs http://127.0.0.1:8422
node scripts/qa/storage-recovery.cjs http://127.0.0.1:8422
```

The first script resumes a disposable final checkpoint with one recorded miss. It checks all 132 eligible routes at 320×568 and 390×844 with `--all`, or twelve representative sources without it. Use `--small` and `--large` to run a single size. It exercises retry, explanation and return for the twelve representative cases, and compares storage before and after the visit. This isolates selection from answer grading.

Also play a complete lesson from a new profile, miss a real multipart question, and check a second browser tab with an active set. Inspect both themes, reduced motion, keyboard navigation, rapid taps on entry and return, and enlarged text on the shortest viewport. At large sizes a long hint can occupy a reading page instead of being cut off inside a fixed footer. Check that the entire explanation is reachable. These checks cover app behaviour, not physical-device performance or measured learning gains.
