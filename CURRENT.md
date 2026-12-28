# Physicsapp · Current handoff

Verified code: 8ef25290

## Status

Stage 2 reached the engineering comparison at [2.27](docs/roadmap/specs/stage2-results.md). [28 lesson pairs](docs/roadmap/specs/stage2-comparison.md). Keep all production lessons full, automatic shortening off and access and grades unchanged. D03, D05, D06 and D07 remain open. No I52 merge. Stage 1 reader stays in QA. EXPO_PUBLIC_REBOUND_PILOT=1 is independent of this lab.

EXPO_PUBLIC_ROUTE_LAB=pilot enables Momentum, Average speed and Velocity. Use all for 28 trials at Practice → Try a prediction or /pilot/routes. Unset to disable. Saved separately under pilot/routes/v1. See src/content/route-lab.ts, src/content/route-extension.ts, src/session/route-lab.ts and src/app/pilot/routes.tsx.

Passed sh scripts/check-quiet.sh (2,033 project tests and two scenes), Chromium touch replay, 84 keyboard paths via scripts/qa/route-lab.cjs with SWEEP=1, flag off and pilot smoke tests. Delayed return simulated. No learner or independent teacher review, physical phone results or real retention data.

## Next

Review 2.08, 2.09 and 2.20 using docs/roadmap/specs/quality.md before release. The 25 text-led blocks still lack bespoke interactive scenes. The pilot has separate history, no new Home or Me claims. Preserve unrelated untracked docs/DESIGN_REDESIGN_PLAN.md and generated_images/.
