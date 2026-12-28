# Stage 2 · Practice routes, 28 December 2026

**2.27 decision — keep all 28 course lessons full.** At 8ef25290 the opt-in lab adds a separate block per lesson. The experiment is reversible and ungraded. No evidence yet warrants making a shorter path the default. D03, D05, D06 and D07 remain open. No course checks, access conditions, Tutor, Me, Home, progress revisions or existing lesson saves changed.

[Stage requirements](../stages/02.md) · [Block scripts and keys](../../../src/content/route-lab.ts) · [Follow-up questions](../../../src/content/route-extension.ts) · [Route comparison by lesson](stage2-comparison.md)

## 2.01–2.08 · Momentum

The common criterion is a correct first signed numerical change of momentum in the specified unit on an unseen rebound without opening help. The unit is supplied, so independent unit selection and method are unobserved. It is one task result. It cannot establish mastery.

| Story | Likely error | Observable success |
|---|---|---|
| US02 | +4 may mean initial minus final or taking the magnitude | Choose the actual step, repair to −4 with help, solve the fresh sled independently and then meet the common criterion |
| US03 | Reuse the practice sign after changing axes or report final momentum | Choose Challenge, retain the definition, meet the common criterion with no warm-up credit |
| US06 | Treat yesterday’s sign or assisted correction as transferable | Meet the common criterion, then independently solve the reversed-axis item at least seven days later |

The [existing lesson](../../../src/content/momentum.ts) already distinguishes stopping and bouncing, building a signed change and summing two bodies. [Fresh](../../../src/content/practice/fresh-momentum.ts) asks for momentum, balance and an inverse velocity. The new block holds mass and incoming velocity fixed and varies only the exit. Make a prediction or skip. Compare the outgoing arrows and distinguish a signed change from its size. Full explains the two stages, Support traces the number line, Challenge retains the definition and fixed-mass condition. The physics for the common check is identical.

### 2.02 · Source boundary

Checked 28 December 2026 against [Pearson IAL Physics Issue 3, July 2021, printed pages 16–17](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Physics/2018/Specification%20and%20Sample%20Assessment/9781446957783_IAL_Physics_Iss3.pdf#page=20).

| Point and page | Observable action | Assumptions and limits |
|---|---|---|
| 4, p. 16 | Assign a sign to each velocity, reverse the axis and distinguish size from component | One dimension and a fixed frame. A change of basis reverses both components. |
| 13, p. 16 | Multiply each velocity by mass and subtract the earlier momentum | Constant mass in kg, speeds in m/s. Δp = m(v − u) follows algebraically. It is not a separate numbered objective. |
| 14, p. 17 | In a separate collision block, sum momenta before and after | Negligible net external impulse for the chosen system. The wall exerts an external force on a single cart. Do not conserve that cart’s momentum. |
| 2–3, p. 16 | Interpret velocity, signed area and time intervals in the companion graph pilot | Piecewise constant velocity. The clock example uses total distance and elapsed time as supporting arithmetic. |
| 7, p. 16 | Compare drop and launch at entry | Same release height, time and initial vertical velocity, uniform gravity, negligible drag. |

### 2.03–2.05 · Key and feedback

| Task and positive axis | Final minus initial in kg m/s | Check via mass times velocity change |
|---|---|---|
| Practice, right | −1 − 3 = −4 | 0.5 × (−2 − 6) |
| Retry, east | 2 − (−6) = 8 | 2 × (1 + 3) |
| A, towards rail | −1.6 − 3.6 = −5.2 | 0.4 × (−4 − 9) |
| B, up | 2.1 − (−4.2) = 6.3 | 0.6 × (3.5 + 7) |
| Delayed, left | 1.5 − (−2.4) = 3.9 | 0.3 × (5 + 8) |

Use A across paths. B is offered after a missed or assisted A. B has a vertical axis and half-unit speed, so empirical equivalence is untested. All answers terminate exactly. Accept decimal point or comma, Unicode minus, leading plus and trailing zeroes. Reject wrong signs, unit strings and nearby values such as −5.1999. No precision credit is inferred. Computations are cross-checked in [tests](../../../src/session/route-lab.test.ts). No independent human reviewer has signed off.

Ask which step was used. Final momentum prompts comparison of two states. Reversed subtraction prompts time order. Magnitude prompts direction. Grams prompt conversion. Correct order prompts brackets and arithmetic. Unknown work gets a neutral axis sketch instruction. Preserve the first answer. A second miss shows the reasoning and calculation. A separate item starts without inherited assistance. No solution is displayed before submission. The prediction can be explicitly skipped.

## 2.09–2.19 · Entry and persistence

- Run Expo with EXPO_PUBLIC_ROUTE_LAB=pilot for three lessons or all for 28. Open Practice → Try a prediction or /pilot/routes. Unset the variable and restart to remove the entry and disable reads and writes. Verified off on a clean browser and pilot with the clocks, opening the full lesson and returning to the same draft.
- At /pilot/routes?entry=welcome and ?entry=experiment the same FirstFlight drop runs after the invitation or immediately. In one local 390 × 844 Chromium replay the choice appeared 457 ms vs 19 ms after navigation returned, including one automated tap in the former. Skip to Home was visible in both. This measures a warm test harness with different cache states. The invitation includes the replay link. The actual first-run tour is unchanged. No inference about human speed or comprehension.
- A goal and time budget are editable and optional. A single prediction suggests extra explanation or a direct check. Skip or expiry after seven days gives the full suggestion. No further intake, score or automatic routing. Resume keeps the same question. Forget predictions removes that signal only. Existing Unit 1 diagnostic remains separate.
- A voluntary choice at preview or observation controls the next block. All checks stay protected. A changed preference cannot replace a live answer. The full lesson link opens the original route. Opening it during input marks help. Results show dated attempts inside the lab only. An optional challenge follows the check. Deferred practice uses local device time and does not infer a failure for absence.
- Saved under pilot/routes/v1 with a revision and queued writes. An unknown revision stops access without replacing data. No baseline step is reordered or migrated. The lab records only its own assistance. It cannot detect external help or validate the device clock.

## 2.20–2.27 · Demonstration and gaps

[Browser replay](../../../scripts/qa/route-lab.cjs) uses local Playwright and EXPO_PUBLIC_ROUTE_LAB=all. Run node scripts/qa/route-lab.cjs for the touch cases and repeat with SWEEP=1 for all 84 paths via Practice. Use PLAYWRIGHT_MODULE and CHROME for nonstandard local installs.

| Momentum run | Preparation | Common check | Simulated return |
|---|---|---|---|
| Full | −4 independently | −5.2 | +3.9 |
| Support | +4, order probe, −4 with help, new +8 | −5.2 | +3.9 |
| Challenge | No practice attempt | −5.2 | +3.9 |

The touch replay changed budget, forgot prediction, restored “-5.” on reload and switched to Forces without diagnosis. Widths 320, 390 and 1240, reduced motion. The keyboard sweep ran 28 × 3 with a dark enlarged-text Support pass in Chromium. A cart label initially overlapped its arrow on narrow screens and was moved. All 56 paired keys were recalculated. The six new tests passed, with 2,033 project tests and two WPH11 scenes passing overall.

Synthetic cases only. Interface issues observed above, simulated arithmetic and sign errors, no measured learner misconceptions, attrition, transfer or week-later retention. 2.08 phone editorial review, 2.09 real entry comparison and 2.20 learner trial remain open. No physical iOS or Android, screen reader, device haptics, native performance or independent teacher review. Run the [study protocol](quality.md) with consent before selecting any default. Keep the 25 text-led blocks as authoring trials. They do not implement every proposed interactive scene. The lab does not certify coverage of all baseline skills or close the stage 1 bank gaps.
