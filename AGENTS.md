# Physicsapp · Edexcel IAL WPH11

Speak Russian to Egor. Use English for UI, lessons, code and commits. Work autonomously within scope. Ask only about significant product decisions. Preserve others' work and model settings. Recent screen feedback takes priority.

## Context

- For “continue”, run `sh scripts/resume.sh` once. It prints [CURRENT.md](CURRENT.md) and local Git changes. Verify relevant changes against source. For a specific request, inspect local changes and the affected files directly.
- Look up just the IDs needed with `node scripts/context.mjs 2.01 US02 D03 L15 steps:L15` (task, story, decision, lesson, inventory).
- Use `rg -n` and focused ranges. Reuse unchanged findings. Consult only relevant sections of docs/PLAN.md, docs/roadmap/STATUS.md or archives when needed. Investigate deeper for physics, data loss or conflicting evidence.
- After a work block replace the relevant CURRENT.md notes (under 1,000 tokens). Keep the last verified code SHA, decisions, checks, gaps and next task with paths. No running log. Update docs/PLAN.md on stage changes.

## Task rules

- Keep Expo Go, TypeScript and Expo Router. Use APP_NAME from src/config.ts, src/theme and src/ui. Respect sound and haptics.
- UI and copy follow docs/PRODUCT_CRAFT.md and docs/DESIGN.md. Use frontend-design for new screens when available. Show the changed flow through completion. Check gestures, narrow screens, large text, 4.5:1 text contrast, 44 pt targets, accessible labels, non-colour cues and reduced motion. Distinguish browser and phone results.
- Lessons follow docs/LESSON_FRAMEWORK.md, docs/WPH11_AUDIT.md and Pearson. For Motion see docs/lessons/{MOTION_EDITORIAL,motion-learning-audit-dec12}.md. Use src/physics for calculations and motion. Independently check axes, signs and units. Allow attempts before reveal and explain specific mistakes.
- Use src/session for progress. Separate solo, assisted and revealed answers. On reorder check progressRevision, migrations and old saves. Tutor is scripted (PRODUCT.md), homework drafts stay in memory. Keep lessons, review and scoring independent of Tutor. Evaluate hints with evals/motion-tutor/README.md.

## Delivery

Reproduce bugs, add regression tests where practical and recheck. During edits use `sh scripts/check-quiet.sh path/to/file.test.ts` for focused tests. Before delivering code run `sh scripts/check-quiet.sh` (npm run check and WPH11 scenes). Inspect failures from saved logs. Report gaps. Review the diff, commit only related changes and push to origin main unless directed otherwise.
