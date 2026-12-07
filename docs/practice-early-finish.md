# Ending a practice set early

Repro on the previous build: open **Revise → Start review** with two questions due, check the first answer, then choose × (also try Continue once, then ×). It returned straight to Revise; both cards still had their old answer count and due date.

- Before any checked answer, × leaves without changing memory or the streak.
- After a checked answer, × offers **Keep going** or **End set**. Keep going/Escape restores the same question, draft and focus. End set counts the checked answers only. A partially marked exam card contributes only its checked parts and their available marks. An unchecked question is not a lapse.
- The summary states how many answers remain unchecked and how many cards are still due today. Only finishing the complete set earns a streak day. The one-off similar problem remains separate from the lesson score and memory.
- The normal Revise entry and a direct practice URL both return to Revise when no other route is available. The Android hardware back handler mirrors ×. Native back gestures are already disabled on this stack route.
- This change covers deliberate in-app exit. It does **not** claim that a hard reload, closing a tab, or killing the process saves a set in progress.

## Regression check

`node --test src/practice/checked-set.test.ts` covers untouched entries, caught errors, explicit marks, mixed/partial exam cards and due-date copy. On an isolated browser profile, check a correct and an incorrect answer with two due items. End immediately and again after advancing; double-activating End set must never add a second exposure. Tab/Shift+Tab stay in the confirmation; Escape returns to ×. Finish both questions in another session to verify that completed sets still earn their normal streak credit. Check on a 320 px viewport and in ordinary light mode.

For a short mixed mock, finish only Velocity graphs in the test profile: answer its three bank questions and part (a) of its single exam card. End the set before part (b). The summary must include exactly one exam mark, two unanswered parts, and no new streak day. No physical device testing is implied by a responsive-browser pass.

## Same-tab web reload

A later change keeps a short-lived draft **in this browser tab**, not in the learner’s progress. A matching hard reload offers the first unanswered question (or next unchecked exam part), and a fully checked set waits for the learner to finish. Checked scores and authored pick IDs survive; typed text and the marking rubric never go into the checkpoint. If a learner opened the written-answer mark point without self-assessing, the screen offers to end with only earlier checked answers. It does not award that point or offer another independent attempt from the revealed rubric.

A fresh navigation or transfer starts clean. Drafts are rejected after three hours, on the next local day, for an unrelated mode, after authored questions change, or if any selected memory card has changed. Only pressing Finish/End set writes practice memory. This is not a cross-device, native restart, or “reopen a closed tab” feature. The normal in-app exit works when sessionStorage is blocked.

Browser regression: check a question in a two-question review. Reload twice: pick up at the second question with memory/streak unchanged. Complete it, reload before Continue and choose See result twice quickly: each card increments once. Repeat with a revealed answer, a written response waiting for self-assessment, a two-part mock paused after a mark, a regular second tab opened from the first, corrupt/stale storage and a mode switch.
