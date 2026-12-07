# Late-lesson variety review

## Scope

All 28 ready lessons in `src/content/course.ts` have a reviewed later figure or observation. The work preserves the existing effective openings and uses the diagram as question evidence, not decoration. New images are intentionally varied: time strips, signed routes, side views, forces, labelled measurements, material specimens, and selected comparisons released only after Check.

The position-graph lesson adds a worked velocity-sign bridge and one graded transfer about turning versus crossing the origin. Both older save revisions map to the right question and keep the original marks.

| Level | Lesson | Later scenario exercised |
| --- | --- | --- |
| Motion | Average speed | `inspection-window` |
| Motion | Distance, displacement and direction | `recall-crossing` |
| Motion | Reading a position graph | `turn-or-cross` |
| Motion | What a velocity graph tells you | `carriage-acceleration` |
| Motion | Motion from another seat | `camera-speed` |
| Motion | Constant acceleration | `westbound-gate` |
| Motion | Free fall and measuring g | `fit` |
| Motion | Adding and resolving vectors | `base` |
| Motion | Two motions, one clock | `tray-transfer` |
| Motion | Motion workout | `cp1-trigger` |
| Forces | Drawing the forces | `pole` |
| Forces | Force and acceleration | `tow` |
| Forces | The push from the floor | `down-slow` |
| Forces | Falling through air | `cyclist` |
| Momentum and moments | Momentum | `rebound` |
| Momentum and moments | Collisions | `gliders` |
| Momentum and moments | Turning forces | `pedal` |
| Momentum and moments | Keeping balance | `moment-about` |
| Energy | Work done | `stairs` |
| Energy | Kinetic and potential energy | `braking` |
| Energy | Where the energy goes | `coaster` |
| Energy | Power and efficiency | `crane` |
| Fluids | Density and upthrust | `ice` |
| Fluids | Viscous drag | `fall-method` |
| Materials | Hooke's law | `side-by-side` |
| Materials | Stress, strain, Young modulus | `halved` |
| Materials | Reading material graphs | `breaking` |
| Materials | Elastic strain energy | `band` |

## Verification

- Checked build: `928a12e`.
- TypeScript and **898 tests** passed.
- Browser: **56/56** initial lesson routes and **56/56** later-screen layouts (320×568 dark reduced motion and 390×844 light normal motion). Geometry warnings are investigated against the rendered glyphs, not treated as defects just because font boxes intersect.
- **84/84** additional compact and short-landscape cases (280×550, 360×640 and 768×440) passed on the first second-pass staging build. Where a diagram is a pair of sketches, both panels count together.
- Grading: **76/76** actual Chromium checks with 28 correct late targets per viewport and deliberate incorrect/partial cases. The underlying answer contract of 111 existing checks is unchanged. The new Position check is appended; the tow exam also recognizes the commutative order of the same requested masses.
- Completed representative lesson journeys: Average speed, Distance/displacement and Velocity graphs on the reviewed release (320/390); additional full lesson journeys on the preceding visual release covered Constant acceleration, the Motion workout, F=ma, Measuring g, the four Energy lessons, both Fluids lessons, all four Materials lessons, and multiple checks in Forces and Momentum. Browser fixtures used disposable progress, never a learner's actual profile.
- Native export: the preceding visual build exported both iOS and Android successfully; current production preview is a web export. No physical simulator, device keyboard, Safari, or trackpad coverage is asserted.

## Rerun

Serve the Expo web export on loopback with extensionless routes mapped to the matching HTML exports. Run with Node that supports TypeScript stripping and Playwright installed in a development environment (optionally provide `PLAYWRIGHT_MODULE` and `PLAYWRIGHT_CHROMIUM`):

    node scripts/qa/lesson-entry.mjs http://127.0.0.1:8240
    node scripts/qa/late-lesson-views.mjs http://127.0.0.1:8240
    node scripts/qa/late-lesson-grading.mjs http://127.0.0.1:8240

Optional screenshots go into `SCREENSHOT_DIR`. The checkpoint fixture and numeric grading comparison use lesson IDs and source authored data, not DOM preload strings or private learner records.
