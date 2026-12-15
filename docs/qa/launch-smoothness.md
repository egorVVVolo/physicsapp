# Launch, map and Momentum: controlled browser comparison

Use two **production Expo web exports** of known commits served on separate local ports. Do not mix Metro development builds with static exports. Verify each root loads before measuring. Leave the machine idle, stop competing builds, and use the same Chromium executable for both. The script does not use a learner's browser; each journey gets an empty browser context and a synthetic record of the 14 lessons before Momentum.

```sh
# Use Node with TypeScript stripping and Playwright installed outside app dependencies.
# If needed set PLAYWRIGHT_MODULE and PLAYWRIGHT_CHROMIUM to the local module and browser.
OLD=http://127.0.0.1:8587
NEW=http://127.0.0.1:8599
QA_ROUNDS=4 node --no-warnings scripts/qa/launch-smoothness.cjs "$OLD" "$NEW" > paired.jsonl
QA_ROUNDS=1 QA_CPU=4 node --no-warnings scripts/qa/launch-smoothness.cjs "$OLD" "$NEW" > stress.jsonl
```

One URL runs a baseline without requiring the Orbit fix. Two URLs enforce a nonzero Orbit drawing area and an accessible Start **before** the animation ends on the second export. For candidate-only CI add `QA_REQUIRE_ORBIT=1`. Optionally set `QA_CAPTURE_DIR` on a separate visual pass for Home, Learn and Momentum PNGs. Screenshots cost time; do not compare a capture run to a timing run.

- Each round runs 320 × 568 dark/reduced and 390 × 844 light/normal. Order alternates old→new, new→old. Compare **within** a profile and CPU setting only. A 4× CDP slowdown is a separate stress check, not a phone model.
- `mounted`, `cold` and `introEnd` are milliseconds from navigation start to the first frame with the Home Start button, its centre accepting hits, and the intro layer leaving layout. `drawn` means the intro SVG had positive dimensions; inspect the rendering separately. The journey lets the intro finish naturally, and does not count Playwright's own tap retries as app time.
- Other times start on browser pointer-up: `catalog` is Learn → Open course map; `map` the first drum mount; `home` a return to Home; `warm` re-entry to the mounted drum; `lesson` the Momentum opening controls; `leave` the restored map. For the map, both the selected, illustrated puck **and** the dock action must have on-screen 44 px hit targets. The suffix `Hit` records this first eligibility; the unqualified time also waits for each ancestor opacity product to reach 0.5. This is a visibility proxy, not a paint timestamp.
- `windows` samples frame callback gaps intersecting the first 500 ms after map actions or 1100 ms after lesson entry. Reports include p50/p95/max, intervals over 50 ms, and observed long tasks. A delayed callback does not prove a dropped presentation frame. Summaries show nearest-rank distributions over runs; with a few samples p95 is normally the maximum. Review raw runs, not small differences or absolute cutoffs.
- Checks include the real route from the selected puck and Home, two static trolleys under reduced motion, pause and final hold, repeatable replay, return to the same selection, no new marks or completion records, and no console, page or HTTP errors. On a physical device also check native startup, haptics, scrolling and sustained frame pacing. Chromium measurements cannot establish Expo Go or production device performance.

## Short-screen entry regression

`node --no-warnings scripts/qa/launch-smoothness-entry.cjs "$NEW"` independently exercises Home → Momentum at 320 × 500 CSS px, DPR 3, dark theme and normal motion. The extra-short screen makes room calculation cross a pagination boundary. With a 4× CPU slowdown only at entry, the first 1500 ms after touch release reveal the old sequence: title alone, apparatus insertion, then the page rail pushing it back. The script checks visible title, close control and apparatus for vertical direction reversals, allowing 1 px rounding. The apparatus itself should not shift once visible. The deliberate horizontal entrance and motion **inside** the SVG do not count. Use `QA_BASELINE=1` to report without enforcing the fix on an older export. A frame sample spans browser callbacks, not a guarantee of screen presentation.

## Find the right build in Expo Go

For a LAN preview, use `./scripts/preview-expo-go.sh --port 8116` from the exact checkout you want to test. It adds the checkout ID to the Expo Go manifest name, such as **Physicsapp Preview · bfaa8ed**. Normal app names, the scheme and the slug stay unchanged. Use the current QR on the same network rather than a recent entry with a similar name. Confirm the iOS and Android manifests and their bundle downloads before sending the QR, especially after changing networks or restarting Metro.

For the Momentum answer screen, run `node scripts/qa/momentum-answer-review.mjs "$NEW"` on the static export. It checks that the trolley, the rejected units and the first hint are visible together, that the first miss survives a reload without giving away the value, and that the corrected answer keeps its original assisted outcome.
