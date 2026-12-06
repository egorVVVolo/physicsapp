# Nightly review: answer footer, Learn drum and keyboard

Only the local `kent/physicsapp-polish` integration branch is involved. Review base `993c037`; normal checkout and observed `origin/main` remain `bd0be74`. No change to a learner's saved schema, grading rules, course content, or public deployment.

## Where the answer design came from

- `2fcd1f8` (2026-11-01, ancestor of GitHub `origin/archive-nov-2` at `68a21c8`) is the earliest matching source found: `src/components/stepParts.tsx`, `StepFooter` wraps a neutral thin-rule footer, a colored check/cross and short inline reason, then its primary action. The 390 px archival images are actual right/wrong responses from that Expo version, not mockups. `631e6e2` retained the same pattern.
- `68a21c8` `src/components/stepParts.tsx` `Footer` later tints the complete region and adds a secondary hint button near the action. `5c4b9cd` and `edaff18`, on main's history, show the later sheet with **Why?** alongside the verdict and **Continue** below. These are distinct from the original neutral footer. The current action row places the new optional disclosure beside Continue, rather than claiming that exact two-button row existed in the first version. `origin/gh-pages` (`f2d68ac`) is generated output, not the source of the historical reconstruction.

## Integrated tips

| Commit | What to check in the real app |
| --- | --- |
| `0a2bc6d` | Position correct/wrong shows a specific reason immediately with one Continue, and no empty Why?. Workout CP1 and Encoder retain 1/1 and 0/1; Why? opens only the additional calculation. Unit retry stays assisted. Revise saves independently answered vs revealed. |
| `2ac29a0` | A 75 px deliberate wheel stroke reaches the next disk and a tiny 12 px tail does not. A second deliberate stroke before the midpoint advances again; reverse returns to the first, and a long 850 px burst reaches the third. Coalesced input first moves by up to 24 px and catches up through subsequent frames instead of a single large step. Reduced motion keeps the non-interpolated path. |
| `6195e20` | At 320×680, 320×568 and 390×844, scroll to the third Motion disk. The return shortcut remains 56×60 px and misses every measured title glyph, then returns to zero and is removed from keyboard/a11y access. Start and close Distance: the dock title must match the restored disk, not just its `scrollTop`. The baseline race was also reproduced with pauses of 65/125 ms between seeing the new title and opening the lesson. |
| `f4b25e4` | On a saved Position Graph question, activate × with Enter. Focus starts at Keep going, and Tab/Shift+Tab stay within Keep going/Leave; the background is unavailable. Escape/Keep going restore the invoking ×. Leave navigates back, and the same saved question appears on reopen. Native keeps the existing view/Android Back path. |

## Verification boundaries

Combined application code `f8c8b14`: `npm run check` (TypeScript plus **831 passing tests**) and Expo production web export. Isolated Chromium on the actual app, 320 and 390 px, light/dark and reduced/normal motion, using saved fixtures rather than changing a learner's own progress. Browser reports include key motion, ability to retry, rollback-safe navigation and saved mark/answer invariants. A repeating case for heavy packets uses wheel events at 0/50/117/184/251/318 ms with deltas 243/220/170/120/67/30 px; the old browser build could stop at y376; the new intent rule targets y752. This desktop-browser evidence is not a bench claim for Safari, a physical trackpad, or iOS/Android gestures. The modal branch built native bundles but this combined batch was not validated on a physical phone.
