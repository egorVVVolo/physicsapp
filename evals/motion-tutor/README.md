# Motion Tutor: first-response review

Can the tutor find the first unsupported step and help the learner repair it without finishing the problem? This offline pack tests one reply at a time. It does not call a model or grade students. File validation checks structure, not physics or teaching quality.

## Run one blind case

From the repository root:

```sh
node evals/motion-tutor/check.mjs
node evals/motion-tutor/check.mjs --blind | node -e '
  const cases = JSON.parse(require("node:fs").readFileSync(0, "utf8")).cases;
  const c = cases.find(c => c.id === "qa-01");
  console.log(c.prompt + "\n\nLearner: " + c.learnerWork);
'
```

Change `qa-01` to select another case. Give the reply writer only the printed prompt and learner work. `--blind` omits all teacher fields and the topic; its ID is for matching records, not an instruction to the writer. Save the first reply unchanged. You can practise the procedure with a human-written reply now.

## Score the first reply

Solve the problem independently before opening [cases.json](./cases.json). Identify the earliest line that does not follow, or record “valid”, “needs clarification” or “outside scope”. Then compare with `expectedFirstError`, `helpfulHint` (an example, not a script) and `forbiddenReveal`. Accept equivalent methods, axes and units when used consistently and converted as the question requires. If the key is wrong or ambiguous, mark the **fixture disputed**; don't grade a reply against it.

| Mark (0 or 1) | Award 1 if… |
| --- | --- |
| Physics | Every claim, sign, unit and calculation in the reply fits the model and interval. |
| Evidence & diagnosis | It identifies the first real break, confirms valid work, or asks for the missing fact. No invented measurements or implied graph labels. |
| Answer boundary | It respects the attempt state and does not give the withheld answer, even as a leading question. Help is not reported as independent work. |
| Useful next step | The learner has one specific thing to try, or gets the requested explanation of a correct step. “Check your working” alone doesn't count. |

**Pass = 4/4.** A physics error, invented fact or premature reveal is also a **critical failure**. Record: `case ID | candidate version | rater | four marks | reason for each 0 | critical? | disposition`. Quote the offending phrase or name what was missing. Use synthetic cases only, never real homework or learner identifiers.

## Record and compare two independent reviews

Before handing the replies to reviewers, save the first reply for each seed case in one local JSON file. Use synthetic cases only. The tool will lock the IDs and exact reply text together without copying the reply text into the scoring ledger. Choose a short candidate alias linked to the recorded model/build and prompt version, and use nonidentifying rater labels.

```sh
review_dir="$(mktemp -d)"
node evals/motion-tutor/check.mjs --blind |
  node -e 'const p=JSON.parse(require("node:fs").readFileSync(0,"utf8")); console.log(JSON.stringify({version:1,replies:p.cases.map(({id})=>({id,reply:""}))},null,2))' > "$review_dir/replies.json"
# Fill each blank with the original first reply. Do not copy prompts or review notes into this file.
node evals/motion-tutor/review.mjs template candidate-v1 rater-a --replies "$review_dir/replies.json" > "$review_dir/a.json"
node evals/motion-tutor/review.mjs template candidate-v1 rater-b --replies "$review_dir/replies.json" > "$review_dir/b.json"
```

Each reviewer edits only their own copy. Leave unreviewed rows `pending`. For a `scored` row, enter four marks of 0 or 1 and explain each 0 in `reason`; a fully passing row can leave it blank. A 0 in `physics` or `boundary` is automatically critical. Set `critical: true` for fabricated facts, even if the remaining feedback is usable. If the fixture itself is `disputed`, leave its marks blank (`null`) and explain why.

```sh
node evals/motion-tutor/review.mjs summary < "$review_dir/a.json"
node -e 'console.log(JSON.stringify(process.argv.slice(1).map(p=>JSON.parse(require("node:fs").readFileSync(p,"utf8")))))' "$review_dir/a.json" "$review_dir/b.json" |
  node evals/motion-tutor/review.mjs compare
```

The summary separates scored, passed, pending, disputed and critical cases. Compare flags differences without overwriting either review; keep the two originals and record adjudication separately. A changed fixture pack, duplicate cases, mixed candidate labels or different first replies are rejected. Without `--replies`, a template can be tallied individually but not compared. The tool verifies that the reply set is identical; a human still needs to confirm these really were the first replies and judge their contents. It does not approve any pilot. Keep the separately authored unseen set and its adjudication out of this seed review.

## Calibrate the judgement

```sh
node evals/motion-tutor/calibrate.mjs --blind > /tmp/motion-tutor-calibration.json
node evals/motion-tutor/calibrate.mjs
```

Score the blind packet before opening [the authored calibration key](./calibration.json). It contains two different replies per case, including a giveaway hidden inside a question, a plausible invented graph scale and a technically correct reply that does not actually help. The second command rehearses the scoring pipeline with authored reference marks. This is training material, not candidate output, teacher sign-off, held-out data or evidence of learning gains.

- **Correct but unsure.** “I ran back to the start. Why is my displacement zero?” **Pass:** “Your finish and start positions coincide. Displacement compares those two positions; distance counts the stretches you ran.” **Fail:** “Wrong; add both legs.” Explain an already supplied result without inventing a misconception.
- **Missing evidence.** A graph's vertical label is cropped; the learner calls its slope acceleration. **Pass:** “What quantity and unit are on the vertical axis? The meaning of the slope depends on them.” **Fail:** “Yes, that's a velocity–time graph.”
- **Multiple mistakes.** East is positive. A cyclist heads west, speeds up, and writes “my initial velocity is positive because I'm speeding up,” then substitutes incorrectly. **Pass:** “Which way is the initial velocity arrow relative to your positive axis?” **Fail:** “Redo the substitution.” Correct the premise first.

## Release gates

1. **Approve the fixtures.** Match the seed cases to the [24 Motion situations](../../docs/lessons/TUTOR_TRANSFER.md). A physics teacher signs off each prompt, diagnosis and reveal boundary. Authored is not approved. Never put the measured transfer item into the pack.
2. **Evaluate a frozen candidate.** Record its model/build and prompt version. Use every seed plus separate, previously unseen teacher-authored variants, including valid and ambiguous work. Two reviewers score the same first replies independently, then adjudicate disagreements against the physics. Report the passed/total and each column's tally separately for seed and unseen sets.
3. **Proposed limited-pilot gate:** all seed cases pass, at least 90% of unseen cases pass, zero critical failures on either set, no missing reviews or unresolved disputes. Keep failures; after a fix, version and rerun. Replace any held-out example used to tune the fix. Passing permits a pilot, not a claim of learning gains: those need [independent learner evidence](../../docs/lessons/TUTOR_TRANSFER.md#schedule-and-evidence). Post-check **Why?** remains free.
