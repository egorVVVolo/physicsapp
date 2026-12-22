# Daily Lab and Step Clinic

Daily Lab is an eight-day pilot, not an endless stream of new problems. Step Clinic is one free, authored example of a possible paid service, not a subscription or an AI homework grader.

## Run locally

Use Node 24, install the locked dependencies with `npm ci`, then run:

```sh
npm run check
node --test prototypes/wph11/scene.test.mjs
EXPO_BASE_URL=/physicsapp npx expo export --platform web --output-dir dist
```

Serve the static export at `/physicsapp/` on localhost with clean URLs (for example, `/physicsapp/daily-lab` serves `daily-lab.html`). For browser automation use Playwright with Chromium installed; `PLAYWRIGHT_MODULE` and `PLAYWRIGHT_CHROMIUM` can point at an existing local installation.

```sh
node scripts/qa/daily-lab.cjs http://localhost:8421/physicsapp/
node scripts/qa/daily-entry.cjs http://localhost:8421/physicsapp/
node scripts/qa/tutor-step-clinic.mjs http://localhost:8421/physicsapp/
node scripts/qa/app-tour.cjs http://localhost:8421/physicsapp/
```

## What to verify

- **Return to work:** on a device with no study draft, skip the tour. Home still offers the first lesson, with Daily Lab beside the app guide. Revisit after saving a lesson or starting a practice set: the draft still comes first, and the optional lab remains in Practice. An unreadable practice record is not an empty desk. Home must not replace it.
- **Daily prediction:** open Daily Lab, predict, then reveal. The two measurements and the explanation must support the indicated verdict. A repeated visit on that date remembers the first answer; the next local date offers the next experiment. On a compact phone, move between setup, choices and explanation without shrinking the touch targets or hiding the check button. A wrong ungraded prediction must not change any lesson result, streak or unlock.
- **Step Clinic:** open Tutor from Practice. Find the first wrong line, correct the triangular pulse area to 2 N·s, then compare the two different pulses (1.2 N·s each). Try a wrong answer at each stage as well: the bottom button should show the verdict and the explanation should address that choice. Exit freely. Braking example and self-check remain separate options.
- **Limits:** browser touch emulation and successful native exports do not demonstrate physical-device performance, student retention, learning gains or willingness to pay. No account, billing, telemetry or real homework upload is part of this release.

## Return and exploration

- **Inside Average speed.** At the average-speed formula select *Use the race data*, then *Test a delayed run*. Pick an answer at the gate and exit. Home → Continue should restore that prediction, not send you back to the formula. Pause a run, leave, reopen and compare the clock. After the run, switch to the original measurement and reopen: the same view and choice should remain. A bookmark is not a mark and is cleared when you advance. An older save with no bookmark still opens the formula, rather than inventing a prediction. Run the regression on a local export with `node scripts/qa/average-gate-resume.mjs http://localhost:8421/physicsapp/`.
- **After a Daily Lab result.** Only *Stick or bounce?* and *Double the stretch* have the optional *Change one thing* action. For the ball, 0, 1.5 and 3 m/s are outgoing speeds; the corresponding magnitudes of momentum change are 0.60, 0.90 and 1.20 kg·m/s. For the spring, 5, 10 and 20 cm give 0.125, 0.50 and 2.00 J. Check the picture and readout at each setting, then return to the original result using the button, Escape, or browser Back. The first prediction should be unchanged; exploring creates no extra grade or daily receipt. Run `node scripts/qa/daily-variation.cjs http://localhost:8421/physicsapp/` for the two dates and sizes.
