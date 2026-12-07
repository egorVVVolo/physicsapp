# The Skill check should not make a learner wait for decoration

Scope: the shared hand-off into the first scored question. In a regular lesson the returning learner goes through the cover. Motion resumes directly at the saved screen. This audit covers both paths; it is **not** a playthrough of every individual activity, nor a physical-device frame pacing test.

The intro always displays the rule, question count and Start button, on a contrasting level-color sheet. The backdrop and decorative rings may finish after the learner leaves. When a long set omits the rings, it also omits their individual audio ticks. The full-screen intro owns the only Close action; the hidden toolbar must not be in the keyboard or screen-reader route.

## Reproduce

1. From the revision under test, export the app (`npx expo export -p web`) and serve its static export on loopback. Extensionless lesson routes must resolve to their exported HTML. Do not mix a deployed older preview with another revision's content registry.
2. With Node 24, run `node scripts/audit-lesson-transitions.mjs --inventory` to enumerate the currently playable lessons. This needs no browser or test account.
3. For real navigation, use `APP_URL=http://127.0.0.1:8240/ node scripts/audit-lesson-transitions.mjs`. The QA environment must provide Playwright or set `PLAYWRIGHT_MODULE` to its absolute installed module path. Set `CHROMIUM_PATH` for a non-default Chromium executable. Production dependencies do not need Playwright.
4. To split effects of theme and motion, add `--full`. By default the configurations are 390 px, light, normal motion and 320 px, dark, reduced motion. For a single lesson set `LESSON=free-body`. Results are JSON on stdout and progress on stderr.

Disposable browser contexts seed only the learner's position, not answers. Each real Start click must land on the authored first question with a displayed action and no new marks. The checker measures visible Start (combined opacity ≥ 0.8), checks button size and accessible Close count, records any live document overflow and page errors, then discards the context. Timing measures the mounted intro, not launch/network time. An intro that takes ≥ 500 ms to expose Start fails even if the click eventually works.

## What was observed against public source bd0be74

- 28 active lessons, 403 adjacent screen pairs in the inventory; the browser sampled the matched assessment hand-off in each lesson.
- In the 390 px light/normal run, the previous intro's Start became readable at median 2,001 ms (range 1,445–2,169). After decoupling the CTA from the decorations: median 3 ms (2–14). In all 56 samples the two accessible Close controls became one and the first question appeared; no marks were awarded on navigation.
- The same static baseline emitted React hydration #418 in all 28 dark/reduced runs both before and after the patch. A temporary 36 px horizontal spill into the first question affected 26 lessons in both configurations and settled to zero. These are separate regressions, **not fixed by this intro patch**. Full-page checks therefore do not pass 56/56 on this public revision even though the assessment hand-offs work. Re-run the harness on the newer candidate that addresses hydration/containment, rather than assuming it is identical to public main.

## Mac review build 632a0e1

- 56/56 actual transitions into the first scored task; no page errors, one accessible Close per splash, no premature marks.
- Start readable at median 2 ms on the 390 light/normal view and 41.5 ms on the 320 dark/reduced view in Chromium. This is measured after the splash mounted, not app launch or native frame pacing.
- The custom Turning forces paper was checked against its real rendered pedal prompt, not the longer source fallback.
