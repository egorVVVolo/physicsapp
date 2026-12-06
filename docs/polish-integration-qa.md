# PhysicsApp polish integration QA

This local integration starts from `81926f2`, the previous review build. `main` and earlier author branches were not edited. Review the build through the local review guide; it is a web preview, not a deployed service.

| Work | Reviewed tip | Scope |
| --- | --- | --- |
| Courses | `96ecad9` | One course spread, one real map action, actual next lesson and progress, noninteractive future units |
| Lesson maths | `6362720` | Structured fractions, indices, powers and radicals in selected lesson scenes; includes braking units and the gravitational-field-strength definition |
| Web map drum | `07b94f9` | Cancels and settles web input without changing the existing native snap path, course gates or marks |
| Map illustrations | `d106a5b` | Five illustrations revised, 23 retained; see [individual decisions](lessons/map-art-audit.md) |
| Fluid physics | `1bc5ca9` | Weight and upthrust at release in glycerol; assumptions for the skydiver's initial acceleration; terminal speed is the steady speed approached in that position |
| Young modulus | `9d11a8c` | Pearson CP3 title/rig, distinct displayed diameter/radius substitutions, a corrected quarter-stress distractor, and compact SVG labels with explicit millimetres |

## What the audits do and do not cover

- The course inventory scanned all 28 active lesson records: 253 authored figure records across 38 kinds, including 25 general graph records. An independent geometry check sampled 51 unique generic graph trace definitions (44 velocity, 7 position) at 1,001 points per line, and checked 18 plot arrays against their declared frames. This does not constitute a visual or scientific review of every interactive variant.
- All 28 **map illustrations** were reviewed individually at representative drum scales in both themes. Five changed: Average speed, Reading a position graph, Free fall and measuring g, Motion workout and Density and upthrust. The integrated browser checked the Courses hero and map art, and the 28-asset gallery.
- `npm run check`: TypeScript and **801/801** tests. The integrated web export passed. Both iOS and Android Hermes exports passed at `3b765ee`, before the final SVG label-only follow-up. Neither is a device run.
- Chromium on the combined web build: Courses → map → back (fresh, started, and finished course; 320×680 and 390×844, light/dark, simulated enlarged text); map wheel/touch interruption/keyboard, next-lesson return, and locked Forces jump; real CP1, SUVAT, projectile, signed Force and acceleration, gravitational field strength, viscous drag, skydiver and Young modulus routes. Young retained its saved `cp2` screen key and original marks; the 320/390 practical resumes and produces 204 GPa, and 320 exam marks were checked independently. CP1/projectile/F–m–a fractions were inspected in the rendered DOM rather than inferred from source. Web text scaling is not iOS Dynamic Type.
- React can report a recoverable hydration mismatch in static deep-link tests with seeded saved progress/theme, also observed on the previous static preview. No simulator or physical iOS/Android UI was exercised.

The observed browser-only limits remain: the previous static preview can also paint the dark tab bar white without reduced motion; the existing next-lesson button partly overlaps long drum titles at 320 px. See the [drum review](learn-drum-scroll-review.md) for the measured before/after settling times and their limits.
