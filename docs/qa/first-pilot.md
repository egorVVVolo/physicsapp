# First pilot: can a learner explain the cart race?

**Plan for 3–5 volunteers who are starting mechanics, 12 minutes each, one at a time.** This covers the opening of Average speed and one Practice question. Physical iPhone checks and student sessions are still pending. No accounts, payments, tracking or store release are part of this test.

## Before handing over a phone

Get permission through the school and use a test phone. Start each session with an empty, disposable profile. Use the same build and address throughout. The app saves progress locally. Discard the test profile between sessions and verify that Home offers **Which lands first?** and **Skip to Home**, never a saved lesson. Never clear a learner's own progress.

Run the [browser preflight](../../scripts/qa/pilot-preflight.cjs) on the candidate commit. The QA machine needs Playwright and Chromium, separate from the app dependencies. Set `PLAYWRIGHT_MODULE` and `PLAYWRIGHT_CHROMIUM` to their installed paths if necessary.

```sh
npm run check
npx expo export -p web
test -s dist/index.html && test -s dist/practice/fresh.html && npx expo serve --port 8586
# In another terminal, with the local static server running:
node scripts/qa/first-flight.cjs http://127.0.0.1:8586/
node scripts/qa/pilot-preflight.cjs http://127.0.0.1:8586/
```

**Pass:** the first script checks all three predictions, replay, a faster launch, interruption, skipping and reset without earning a mark. The second gives four PASS lines. Each run starts at Home with its own empty, disposable Chromium profile. The two lesson runs predict a landing, open Average speed from the result, predict the cart race, correct a clock reading, test a four-second delay, then leave and resume the same step from Home. The other two skip the experiment before opening Practice.

| Phone viewport | Route to Practice | Answer history | Expected result |
|---|---|---|---|
| 320 × 568 dark, reduced motion | After the lesson opening | Miss, reload, retry | Corrected on retry, 0 of 1 on your own |
| 390 × 844 light, normal motion | After the lesson opening | Correct first time | On your own, 1 of 1 |
| 320 × 568 dark, reduced motion | Direct from Home | Hint, then correct | With a hint, 0 of 1 on your own |
| 390 × 844 light, normal motion | Direct from Home | Miss, reload, read Why?, retry | Correct after seeing the solution, 0 of 1 on your own |

Every run closes Chromium **before submitting the selected answer**, restarts it with the same profile and reopens Practice through Home. A pending retry must say **Retry in progress**. Check that the selected answer, previous checks and help flags survive. Reading Why? after success, reloading the receipt and reopening the answer must leave exactly one result with the original first attempt. The test also checks touch targets, a live reduced-motion change and a saved sound preference. Stop the server after testing.

For a stale preview, verify the serving checkout and current QR host and port before opening Expo Go. A shared app name and version do not identify a build. In Average speed, look for **Test a delayed run** after **Use the race data**. The first reading is 8 s, changing to 12 s only after a prediction and **Run with the wait**. This checks the lesson revision, not the exact commit.

**Physical gate:** repeat that route on an actual iPhone using the intended delivery method. Record the build and whether it ran in Safari or Expo Go. Check the keyboard leaves **Check time** reachable, the close sheet cancels safely, a background/return keeps the step, and sound, haptics and reduced motion match the device settings where supported. Repeat with larger text. Block the pilot on crashes, lost work, unreachable controls, unreadable content or incorrect marking. A browser pass cannot clear this gate.

## Read aloud, one prompt at a time

> We're checking the app. This isn't graded. You can stop whenever you want. Please don't enter personal details. Say what you're expecting as you go.

1. **Start (1 min).** “What would you try first?” If they try the experiment, ask “What if the sideways speed doubled? What makes you think that?” A skip is fine. Then ask “Can you find the first lesson? Which cart do you think will win, and why?”
2. **Explore (4 min).** “Try it. Talk me through the result. Carry on until you see ‘Put the steps in order’, then pause.” If they make a mistake, wait. Ask “What would you try next?” rather than explaining the controls.
3. **Return (2 min).** “Leave the lesson. Now find where you were.” Once back, ask them to leave again.
4. **Transfer (2 min).** Put the phone face down. “A cyclist travels 30 m at 5 m/s, waits 1 s, then travels 30 m at 10 m/s. What's the average speed for the whole trip? How did you work it out?” Allow scratch paper.
5. **Practice (3 min).** “Find one practice question. Answer it, then find the explanation. What does your result mean? Which part, if any, would you come back to?”

## Facilitator key and decision

Keep this section off the student's screen. Do not prescribe a wrong answer or show the key during the tasks. Only tally group totals if approved. No names, recordings, screenshots, copied answers or analytics. If someone stops, discard their session. If they need a direction or a physics hint from you, leave that task out of the success count but keep it in the denominator.

For the optional opening, listen for a distinction between the distance across and the time to fall. With no air resistance, both balls start with zero vertical speed and have the same downward acceleration. Doubling the sideways speed doubles the range without changing the fall time. Keep this observation separate from the cart score.

| Unprompted success | What to look for | Count |
|---|---|---|
| Start and explain | Makes a prediction, then explains A spends less time at 3 m/s. The prediction itself can be wrong. | __ / __ |
| Return | Reopens the same ordering task without directions. | __ / __ |
| Transfer | Gives 6 m/s with reasoning: 60 m divided by (6 + 1 + 3) s. A simple mean gives 7.5; omitting the wait gives about 6.67. | __ / __ |
| Practice | Finds the one-question set and its explanation. Can explain the score. A correction does not count as first-try success. Reading **Why?** after a correct answer preserves the mark. | __ / __ |

**Fix first:** stop on any technical blocker or another person's saved work. With fewer than three completed sessions, leave the decision open. Otherwise aim for at least 3/3, 3/4 or 4/5 on **each** row before expanding. A missed threshold calls for a targeted change and another small pilot. For example, if learners navigate well but omit the stop, revisit the elapsed-time explanation before adding more questions.

**Next:** if the gates pass, try a full lesson and an unfamiliar follow-up on another day. A small supervised run can reveal friction; it cannot establish retention or readiness for sale.
