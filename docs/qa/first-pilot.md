# First pilot: can a learner explain the cart race?

**Plan for 3–5 volunteers who are starting mechanics, 12 minutes each, one at a time.** This covers the opening of Average speed and one Practice question. Physical iPhone checks and student sessions are still pending. No accounts, payments, tracking or store release are part of this test.

## Before handing over a phone

Get permission through the school and use a test phone. Start each session with an empty, disposable profile. Use the same build and address throughout. The app saves progress locally. Discard the test profile between sessions and verify that Home says **Start**, never **Continue**. Never clear a learner's own progress.

Run the [browser preflight](../../scripts/qa/pilot-preflight.cjs) on the candidate commit. The QA machine needs Playwright and Chromium, separate from the app dependencies. Set `PLAYWRIGHT_MODULE` and `PLAYWRIGHT_CHROMIUM` to their installed paths if necessary.

```sh
npm run check
npx expo export -p web
test -s dist/index.html && test -s dist/practice/fresh.html && npx expo serve --port 8586
# In another terminal, with the local static server running:
node scripts/qa/pilot-preflight.cjs http://127.0.0.1:8586/
```

**Pass:** two PASS lines, 320 × 568 dark/reduced and 390 × 844 light/normal. Both start at Home without seeded saves, try a wrong clock reading and correct it, leave and resume in a new tab, finish Practice, reload the result and change a sound preference. The small screen reloads a wrong answer before retrying. The larger one takes the first-try path. Both check touch targets and a live change to reduced motion. Stop the server after testing.

**Physical gate:** repeat that route on an actual iPhone using the intended delivery method. Record the build and whether it ran in Safari or Expo Go. Check the keyboard leaves **Check time** reachable, the close sheet cancels safely, a background/return keeps the step, and sound, haptics and reduced motion match the device settings where supported. Repeat with larger text. Block the pilot on crashes, lost work, unreachable controls, unreadable content or incorrect marking. A browser pass cannot clear this gate.

## Read aloud, one prompt at a time

> We're checking the app. This isn't graded. You can stop whenever you want. Please don't enter personal details. Say what you're expecting as you go.

1. **Start (1 min).** “Find the first lesson. Before you choose, which cart do you think will win, and why?”
2. **Explore (4 min).** “Try it. Talk me through the result. Carry on until you see ‘Put the steps in order’, then pause.” If they make a mistake, wait. Ask “What would you try next?” rather than explaining the controls.
3. **Return (2 min).** “Leave the lesson. Now find where you were.” Once back, ask them to leave again.
4. **Transfer (2 min).** Put the phone face down. “A cyclist travels 30 m at 5 m/s, waits 1 s, then travels 30 m at 10 m/s. What's the average speed for the whole trip? How did you work it out?” Allow scratch paper.
5. **Practice (3 min).** “Find one practice question. Answer it, then find the explanation. What does your result mean? Which part, if any, would you come back to?”

## Facilitator key and decision

Keep this section off the student's screen. Do not prescribe a wrong answer or show the key during the tasks. Only tally group totals if approved. No names, recordings, screenshots, copied answers or analytics. If someone stops, discard their session. If they need a direction or a physics hint from you, leave that task out of the success count but keep it in the denominator.

| Unprompted success | What to look for | Count |
|---|---|---|
| Start and explain | Makes a prediction, then explains A spends less time at 3 m/s. The prediction itself can be wrong. | __ / __ |
| Return | Reopens the same ordering task without directions. | __ / __ |
| Transfer | Gives 6 m/s with reasoning: 60 m divided by (6 + 1 + 3) s. A simple mean gives 7.5; omitting the wait gives about 6.67. | __ / __ |
| Practice | Finds the one-question set and its explanation. Can explain the score. A correction does not count as first-try success. Reading **Why?** after a correct answer preserves the mark. | __ / __ |

**Fix first:** stop on any technical blocker or another person's saved work. With fewer than three completed sessions, leave the decision open. Otherwise aim for at least 3/3, 3/4 or 4/5 on **each** row before expanding. A missed threshold calls for a targeted change and another small pilot. For example, if learners navigate well but omit the stop, revisit the elapsed-time explanation before adding more questions.

**Next:** if the gates pass, try a full lesson and an unfamiliar follow-up on another day. A small supervised run can reveal friction; it cannot establish retention or readiness for sale.
