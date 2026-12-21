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
