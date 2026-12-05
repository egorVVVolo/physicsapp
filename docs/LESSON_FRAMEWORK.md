# Lesson Design Framework — Physicsapp

Nov 4, 2026 · updated Nov 11, 2026 (section 1b: lesson format v2 overrides older sections) · Egor

## 1. Purpose and how to use

Use [PRODUCT_CRAFT.md](PRODUCT_CRAFT.md) for owner preferences, prerequisites, learning flow, motion and review. Use this guide for WPH11 alignment, original exam items, the misconception bank, typed step mechanics and physics validation. The dated formats below describe different generations of lessons. Identify the target player before choosing a template. Existing tests and saved progress remain compatibility constraints. A change to a tested format needs an explicit change to its contract.

Draft the smallest spec that explains the learning decision. The designer selects the example, checks the physics and brings Egor a playable slice when the presentation is uncertain. Sections 12–15 supply domain material, a template and review prompts.

## 1c. Lesson format v3 (22 Nov 2026)

**Supersedes 1b where it conflicts.** Owner's decisions (plan: `docs/V2_PLAN.md`, section 2): flat fills in figures; the app does the arithmetic (the learner builds the solution, there is no typing of numbers); a lesson takes 10–12 minutes. Since 25 Nov 2026 every lesson of the course follows v3: `src/content/rules.test.ts` checks every rule below for all lessons (`v3Problems`), `chapters` and `cast` are required in the `Lesson` type, and a synthetic lesson in the same file proves each rule is caught. A new lesson must pass them from its first commit.

**Rules (checked by the test):**
- **length** — the story has 12–16 screens; the Skill check exactly 4.
- **variety** — at least 5 different interactive kinds in the story (predict, choice, tapFig, explore, build, order, spotError, sort, estimate, worked, graphPick).
- **choice** — at most 35 % of the story's interactive screens.
- **row** — never three screens of the same kind in a row.
- **text** — at most 3 text screens without their own figure (the others carry the last figure, small and still).
- **check** — the Skill check is one `build`, one of `order / spotError / sort / graphPick`, one `choice` or `tapFig` whose options differ by idea, and last an `examCard` with 2 parts.
- **numbers** — at most one choice per lesson whose options are all numbers.
- **unsure** — every predict ends with "I'm not sure" (`id: 'unsure'`).
- **chapters** — exactly 3: the puzzle → building the idea → back to the puzzle (`chapters`); the Skill check stands apart.
- **cast** — the lesson lists its people (`cast`); no name comes back in another revised lesson (Rose in Forces is a deliberate link: give her lessons one shared entry when that comes up).

Also (not checked automatically): options are shuffled per screen (A1); data are picked so results come out in 2–3 significant figures where the physics allows (g stays 9.81).

Found in D5: the slider of an `estimate` starts in the middle of its scale, so pick a scale whose middle is not near the answer; the small scene above a `graphPick` must not show the result (no "string slack", no final velocity).

Two things found while building the pilot (D1): `**bold**` is not drawn in the steps of a `worked` screen (write plain text there); the figure of an `estimate` screen must not draw the answer before Check (no `disp: 'unknown'` arrow on a track: it is drawn at its real length).

**Polish rules (V3, 28 Nov 2026; checked by `polishProblems` in `rules.test.ts` for every lesson):**
- **unit** — every box of every build (story, Skill check, exam-card parts) has at least one wrong chip in the same unit: a named mistake with its hint, its number from `src/physics/` (g, 9.81 N kg⁻¹, is the one exception).
- **prompt** — a build's question never spells out the formula: no `=`, `÷` or `×` in it.
- **choose** — at least one build in the story asks which equation (2–3 options, the wrong ones real mistakes with hints).
- **after-predict** — the screen straight after the prediction is not a text screen.
- **revisit** — the return to the puzzle comes no earlier than 60 % of the story, with at most 3 screens after it.
- **ending** — the story does not end on a text screen (usually a transfer question: the same idea in a new situation, no numbers).
- **spot** — two spot-the-error screens in a lesson have the wrong line in different places, one of them first or last; each has at least two lines with numbers.
- **words** — a text paragraph has at most 40 words, a question at most 35.
- Across the course (test): at least 30 % of spot-the-error screens have the wrong line first or last; no build box can be filled by its unit alone. Build chips are shown shuffled (`shuffledChips`), never with the first box's right chip in front.

**New step kinds** (each has a live sample on the hidden page `/gallery/steps`, content in `src/content/samples.ts`):

| Kind | The learner | For | Checked |
|---|---|---|---|
| `build` | picks the equation (optional), taps value chips into its boxes; the app computes and counts the result up | every calculation | each box; a wrong chip shakes with its hint |
| `order` | taps 3–5 statements into numbered rows | "Explain" chains, the steps of a practical | the first wrong row and all after it, with a hint |
| `spotError` | taps the one wrong line of a 3–5 line solution | classic mistakes | the exact line; its fix slides in |
| `sort` | taps an item, then one of 2–3 bins | scalar/vector, work/no work, elastic/plastic | every item in place; wrong ones shake and go back |
| `estimate` | drags a ruler to a guess; Check plays the truth and drops its mark with the tolerance band | intuition before the calculation | within the tolerance (`estimateOutcome`) |
| `worked` | opens a solution step by step, may pick the last line | a model before a build | not counted |
| `graphPick` | flips through graphs A · B · C, one full sheet at a time (segments or swipe) | motion, force–extension, stress–strain graphs | the exact graph |
| `examCard` | answers parts (a), (b) with command words and marks, one try each | the last Skill check question | per part; marks kept in the run |

## 1b. Lesson format v2: decisions of 11 Nov 2026, night (supersedes everything below where it conflicts)

The owner played the Blueprint L4 and rejected both the lessons and the look, then sent 60 screenshots of Brilliant. What we take from them:

**Story, not drills.** One small topic from the specification per lesson (for example "normal reaction", not "dynamics"). The lesson is a short story around one puzzle:
intro (title, one or two sentences, a figure) → a prediction with no right answer → screens that build the idea, each followed soon by a question → back to the puzzle, now answerable (`revisitOf`) → **Skill check** (3–5 exam-level questions, one try, "Why?" only after the answer) → **Lesson complete** with the honest tally.

**One focus per screen.** A screen is either text (at most two short paragraphs, optionally one definition card) or a figure with one sentence. Never a picture and text saying the same thing. Text screens are welcome when the text is the focus. Limits live in `src/content/rules.test.ts`.

**Six screen kinds** (`src/content/types.ts`): `intro`, `text`, `predict`, `choice`, `explore` (a slider drives the figure through the physics model, then a light question that is not counted), `tapFig` (answer by tapping something drawn on the figure).

**Answers and honesty.** Check → green sheet "Correct!" with Why? and Continue, or red "Not quite" with the wrong option's hint and Try again. The second miss in the story shows the answer (revealed); one miss in the Skill check shows it. Outcomes: independent / assisted / revealed (`src/session/logic.ts`). Predictions and explore questions have no outcome. After the answer the figure may show what the question hid (for example the real N arrow).

**Look: "Brilliant + engineering drawing".** White page, ink text, one dark pill button with a bottom lip, answer cards with a corner badge when right or wrong, a thin progress bar plus one dot per Skill check question (course blue, like the map). The memorable part is the figure: a drawing sheet on pale drafting paper with `FIG. n` and the given values in IBM Plex Mono, flat line art, a centre-of-gravity mark, hatched floors. **Every force is drawn in one signature colour** (the course blue of the map since 12 Nov, so red only ever means "wrong"); other vectors are told apart by shape (motion = outline arrow, acceleration = double chevron). Space Grotesk for titles and buttons, IBM Plex Sans for reading. Mono caps only inside figures. No mascot, no purple gradients, no XP or streaks yet.

**Course map.** Home is a map of Unit 1: levels follow the specification, each lesson is a puck on a path (done / current / soon), a card at the bottom starts the picked lesson. `src/content/course.ts` lists every lesson (with a one-line `about`); a test checks that all 32 WPH11 points are covered.
Map v3 (12 Nov; the owner rejected the red and the glossy look as "boring", then picked mock-up 2 of three): **flat vector 3D** like Brilliant — every surface one solid colour, depth only from facets (top, side band, white ring broken in four), no gradients, gloss or blur. One calm course blue (`courseBlue` in `src/theme/tokens.ts`), lessons not built yet are flat grey pucks. Clean white level plate with a coloured border and lip ("LEVEL 2 / Forces"), no path between pucks, pucks zigzag in two columns, the bottom card holds only the title and the button (a Soon lesson adds one line on what it covers and a disabled "Coming soon"). Kept from v2: pucks sink when pressed, a flat icon tile bobs over the next lesson, a pulsing ring around the picked puck, the pinned plate changes as you scroll, a round button scrolls back to the next lesson, pucks pop in once. Code: `src/map/`, `src/figures/Puck.tsx`, `LessonIcon.tsx`, `CourseIcon.tsx`. With the React Compiler on, Reanimated shared values must use `.get()` / `.set()`, not `.value`.

Lesson polish (12 Nov): **the puzzle has a real number.** Scales show kilograms like real bathroom scales (N ÷ g): 60.0 kg at home, 69.2 kg in a lift starting up. The reading is hidden while a question asks about it and appears after Check (`reading: 'afterCheck'`). **Figures move by the model:** a moving lift is shown by the shaft walls sliding past the car (s = ut + ½at², the clip stops before a slowing lift would turn back), N grows out of the "?" stub after the answer and follows the slider smoothly, the display counts to its new value. Every moving figure has a pause button on the sheet; with reduced motion nothing moves. **Every figure is the same size on every screen** (`Sheet`, max height 270), so the drawing never jumps between screens. Code: `src/figures/anim.ts`, `LiftFigure.tsx`.

Lesson polish, part 2 (12 Nov, owner: "more explanation at the start, smoother motion, better drawings, no repeated question, a richer end screen"): the start explains weight, the free-body diagram, N and the spring inside the scales (a cutaway figure that squashes and counts up) before any formula. **The revisit is a new question** (what number do the scales show now: 69.2 kg, with named wrong options), never the prediction repeated. A Skill check question moves the idea to a new context (book on a table). **Drawings:** one shared person (arms, hands, shoes, hair) and flat-3D scales in `src/figures/people.tsx`, reused by every figure; the third-law figure puts N and P on one line with letter badges. **Motion:** the shaft runs on the UI thread (Reanimated frame callback, exact steps of s = ut + ½at²), never restarts when the slider moves (a eases to the new value); the slider moves in 0.1 steps. **Lesson complete:** the puck drops in with a burst of force arrows (one moment), then the puzzle solved as a figure (`recap` in the lesson: two lifts, 60.0 kg and 69.2 kg counting up), the Skill check dots, the honest tally counting up, "You can now".

Lesson polish, part 3 (12 Nov, owner: "the third-law figure is unclear, the lift blinks, add more transitions"): **the third-law figure is an exploded stack** of three white zones, `FORCES ON YOU / ON THE SCALES / ON THE EARTH`; every arrow starts on its own body with a dot at the point of application (W at the centre of gravity, N at the soles, P on the scales' top face, E on the Earth's surface). The first time it is met (`explode: true`) the bodies start stacked and move apart, then the arrows grow one by one; once the pair is found a green bracket joins N and P ("same size, opposite direction"). **The lift never blinks or restarts:** the shaft speed follows v' = a continuously; a speeding-up lift stops gaining speed at 3 m s⁻¹ (a cartoon limit, otherwise the marks blur) while the acceleration chevrons keep drifting; a braking lift stops exactly at v = 0, rests 0.6 s and eases back up. **Motion everywhere, once:** each screen slides in and its blocks rise one after another (`src/ui/motion.tsx`), the progress fill glides, a Skill check dot pops, a right answer card pops with sparks and the verdict sheet springs up, force arrows grow when a figure appears. Reduced motion turns all of it off.

Lesson polish, part 4 (12 Nov, owner: "why is N on the right? keep the forces where they act, change the person instead; bigger; the black frame looks bad; the pucks wobble like jelly"): **every force acts on the centre line of its body** — W from the centre of gravity, N from the middle of the soles, P from the middle of the scales' top face, E from the Earth's surface. Never shift an arrow sideways for room: change the drawing instead (the person is drawn large and pale, so arrows read over the body and W and N do not meet; the scales are drawn larger so P fits inside them). Letter badges sit to the right; the green pair bracket stays. The pairs figure may be taller than the others on the sheet (`PAIRS_MAX_H`). **Where a force acts is always shown** when it is first introduced (FIG 4: a dot in the middle of the soles and an N arrow on the person). **The given values the screen uses are written in the sheet header** (FIG 3: m and g). **Chosen = soft course blue** (border + pale blue fill) for answer cards and chosen parts of figures; never a black frame. **Entrances ease out, they never bounce** (map pucks: timing, not spring).

Interface polish 1 (12 Nov): **key words in bold** (`**word**` in lesson text; the stars do not count toward the length limits and must come in pairs). **Questions are set in Space Grotesk**, so a question never looks like reading text. **Text screens start at the top**, never floating in the middle. **A prediction has no extra line:** once picked, the button itself says what comes next (`after`, "Let's find out"). **The verdict sheet never hides the answers:** while it is up the screen gets room underneath and scrolls so the cards (and the one you picked) sit just above it. **A disabled main button keeps a grey lip**, so it still reads as a button. **Haptics on the phone** (`src/ui/haptics.ts`, expo-haptics): a light tick on every pick, a success or error buzz on Check; nothing on the web.

Interface polish 2 (12 Nov): **× asks before leaving** (`src/lesson/LeaveSheet.tsx`): a white sheet slides up over the dimmed lesson — "Leave the lesson?", "Your progress is saved…", the dark main button **Keep going**, a quiet text button Leave. Tapping the dimmed lesson also stays. On the first screen × leaves at once (nothing to lose). Android back asks the same; iOS swipe-back is off in a lesson. **A lesson rises from the bottom** over the map and drops back down (native stack `slide_from_bottom`; visible on the phone only, the web has no route animation).

**Design system v1 (12 Nov, evening): `docs/DESIGN.md` now owns the look, motion and sound.** What changes for lessons, step by step as its rounds are built: every colour has one meaning (blue = force and choice, yellow = earned, the level's colour = where you are, green and red = the verdict only); a figure draws itself the first time it appears and stays in place when the next screen uses it too; the Skill check opens with a flood of the level's colour; Lesson complete gets a stamp (gold only when every Skill check answer was right on the first try), a notebook card with the lesson's formula (`card: { formula, idea }` in the lesson file) and the momentum top. "No XP or streaks yet" above is superseded: a day streak and notebook cards are planned, still no points, leagues, mascots or confetti. Sounds are listed in `docs/DESIGN.md`, section 7.

**Reference lesson:** `src/content/normal-reaction.ts` ("The push from the floor", points 8, 9, 10, 12, and 3 in the Skill check). Copy its shape, not its text.

**Superseded:** "idea → question pairs" (10 Nov), "the scene is ~60 % of the screen", "every question has a separate how-to-answer line" (now only on `explore` and `tapFig`), the Blueprint dark stage, the balloon carrier, sessions Core / Exam workout (one lesson = story + Skill check for now).

## 1a. Decisions of 9–10 Nov 2026

Agreed with Egor after the visuals research (`docs/research/visuals-2026-11-09.md`) and the balloon prototype (`prototypes/balloon-step.html`, kept as a reference only).

**Sessions**
- A core session is about **10 minutes**: present → practise → close. Deeper follow-up sessions come later: *Tricky cases* (harder cases, no worked examples) and *Exam workout* (mixed topics, exam format, marks shown). Section 4 defines what goes into each session.

**Screen and visuals**
- **Big scene, one object in focus.** The moving object fills the scene; at any moment only one thing asks for attention. On a small phone a combined scene + graph is unreadable (owner's verdict on prototype B).
- **Scene and graph are separate views,** never squeezed side by side. The graph gets its own full-width view (its own step, or a switch on the same step); both still run on the same model and clock `t`.
- **One screen, no scrolling.** Condition, scene, question, answers and one primary button fit on a phone screen.
- **The problem statement is always complete and visible** while the learner answers.
- **Playback auto-continues.** It pauses briefly at key events (top, return, impact) with a short caption on the scene, then carries on by itself. Tap the scene to pause. No "Continue" buttons.
- **Minimal controls:** one small replay button; after playback, drag on the scene or graph to scrub. No speed buttons or sliders by default.
- **Wrong answer plays out on the scene** (ghost of the learner's answer next to the real motion, frozen where they diverge, gap labelled).
- **Flat schematic bodies, fixed world frame** (no follow camera), arrows start at the point of application and carry symbol, value and unit.
- **Colour:** the prototype looked too grey. Keep a light base, but use clearer, more saturated accents and less grey; final values are set in the M1 design tokens and checked for contrast.

**Calculation on a phone**
- The learner never does arithmetic in their head. They choose the relation and the values (with signs); the app solves.
- Multiple-choice options are used only where the options can be told apart without calculating (sign, direction, ratio, which method).
- Numeric exam steps get a built-in calculator.

**Stack:** react-native-svg + Reanimated + Gesture Handler, analytic models in `src/physics/`, no physics engine. Check which SDK the store Expo Go runs before creating the project.

**Decisions of 10 Nov** (after the project review, `docs/research/review-2026-11-10.md`)
- **One path per lesson,** at exam level (Intermediate). A worked example appears only after an error. A separate novice path waits for pilot evidence.
- **Six step types** for the first build (section 5); others are added when a lesson needs them.
- **Pilot build first:** three lessons (L4, L3, L2), each with a Core session and an Exam workout; no placement, no accounts, no review scheduling yet.
- **The "wow" checkpoint** is one full Core session played on a phone.
- The sections below were rewritten on 10 Nov to match. Section 14 (reference lesson L2) is **not yet rewritten** and must not be copied.

**Decisions of 10 Nov, evening (design pass after the first L4 build, owner verdict "ugly, overloaded, childish")**
- **Lesson flow is idea → question, repeated** (one idea on one screen, shown on the scene with one sentence, then a question that checks it), then spot-error and an exam-format step. This replaces "problem first, example only after an error" for the pilot. Idea steps have no outcome and are not counted in the honest tally.
- **Look:** a dark stage (scene + progress + centred question) over a light sheet (answers, feedback, one primary button). Colours carry meaning only: velocity cyan, acceleration coral, right green, wrong rose. No paragraph conditions (givens live on the scene or as small pills), no trail dots, no readout row, no graph switch in a step. Feedback ≤ 45 characters, captions ≤ 38, idea line ≤ 70, question ≤ 48.
- **Interaction:** a chosen answer shows live on the scene before it is committed (an arrow on the held object); the button is named by the action ("Let go"); in the build step every stage is its own screen and a tap on a choice commits at once.
- **Carrier is a hot-air balloon** (sandbag released from a rising balloon). Illustrations are simple, flat, soft shapes; anything more detailed needs an asset from the owner.
- The sections below that describe the older layout (graph switch, readout, conditions) are superseded by this block where they conflict.

**Decisions of 11 Nov (second design pass, owner: "more creative answers, bigger scene, Duolingo/Brilliant style, a bit more adult")**
- **Look:** light theme (white page, pale sky scene, ink-navy chunky button with a bottom lip). The scene takes most of the screen; the answer strip is slim; after Check a green or red banner slides over the strip with one line and Continue (Try again on a build stage). The dark stage of 10 Nov is superseded.
- **Answer on the scene, in different ways, each chosen for what it teaches:**
  - drag the velocity arrow on the sandbag (sets direction and size, the learner sees their vector next to the balloon's);
  - strobe: three frozen moments (rising, top, falling), tap to set a on each (catches "a = 0 at the top" and "a follows the motion" at once);
  - drag s from the release point to where it ends (the sign comes from a direction the learner drew);
  - tap-turn the acceleration arrow;
  - tap the landing time on a time line where t = 0 is the release (the negative root is visibly "before the release");
  - spot the error: the student's working is drawn as arrows; tap the wrong one (v pointing up at the ground);
  - number tiles into the equation in the exam (a wrong-unit tile is possible and telling).
- **Ordinary choice stays where choosing is the skill:** which equation, and what the sign of an answer means.
- Bigger balloon (scale 0.72) and sandbag (about 36 pt). Every wrong answer still plays as a ghost from the model.

**Decision of 11 Nov, evening ("Blueprint" look, chosen by the owner out of five mock-up directions)**
- **Look:** a light page (`#F5F8FC`) around a **dark-blue stage with a fine 20 pt grid** (`#0F3B73`), like an engineering drawing. The question sits on the stage in white; the "how to answer" line sits just under the stage in blue; answers, the verdict banner and the button stay on the light page. This supersedes the "pale sky scene" of 11 Nov (the rest of that block stands).
- **Colours on the stage** have their own brighter twins (`stage` in `src/theme/tokens.ts`): velocity cyan, acceleration coral, white handles and labels. The page keeps the darker ones (`palette`). The contrast test covers both.
- **Type:** Space Grotesk for questions, titles and buttons; IBM Plex Sans for everything else (loaded with expo-font, work in Expo Go).
- **Buttons and cards are flat** (no bottom lip); the progress bar is a thin navy line.
- **Start screen:** a blueprint card with the swaying balloon; after the lesson is done the card shows the height–time graph from the model. The graph is not shown before: it would answer the first question.

## 2. Learner model

The **default reader is the Intermediate learner**: a strong A-level student who knows the formulas and makes the classic mistakes. The pilot runs in a strong school, where the main risk is "too easy".

| Learner | Who they are | What they need | How the lesson serves them |
| --- | --- | --- | --- |
| Intermediate (default) | Knows the formulas, makes classic mistakes (signs, slope vs height, wrong SUVAT) | Problems first; feedback aimed at the exact mistake; no re-teaching | The one path of every lesson |
| Needs support | Comfortable with algebra, weak on physics formulas | Meaning before symbols; a worked example; which relation and why | Same path; a worked example and a second, similar problem appear after an error |
| Advanced | Solid, wants exam-level stretch | Multi-step, unfamiliar contexts, "show that" questions | Trap problems in Core, then the Tricky cases session |

**Level of content** is Foundations / Intermediate / Advanced per step (prior knowledge needed + reasoning steps + independence), not age or number size. Ugly arithmetic never makes a step "hard".

**Entry:** in the pilot build everyone starts at lesson 1, step 1. Placement comes with the full MVP and only recommends where to start; it never changes the path inside a lesson.

**Arithmetic rule:** the learner never does arithmetic in their head. They choose the relation and the signed values; the app solves. Numeric exam steps have a built-in calculator.

## 3. Core principles

Ten rules, each tied to evidence; when a lesson idea conflicts with one, the rule wins unless Egor decides otherwise.

1. **One idea per lesson.** A lesson teaches one transferable idea (“area under v–t is displacement”), not a topic.
2. **Predict before you see.** Every lesson opens with a prediction the learner commits to; the animation never reveals the answer before “Check”.
3. **Problem first, example on error.** Worked examples help novices most and lose value as expertise grows (expertise reversal). Our default reader is not a novice, so a step starts with the problem; the worked example is shown only after a wrong attempt.
4. **Fade, don’t jump.** After a worked example the learner gets the same type of problem again with new values, not a harder one.
5. **Aim at a named misconception.** Every lesson targets at least one entry from the misconception bank; every wrong option maps to one.
6. **Meaning before symbols.** Quantities are shown on the scene before they appear in an equation; equations are built from tiles that point back to the scene.
7. **One screen, one job (Mayer).** Remove decoration (coherence); highlight what matters now (signaling); labels sit on the diagram (spatial contiguity); captions appear with the motion they describe (temporal contiguity); playback is cut into segments by short automatic holds at key events, and a tap pauses it (segmenting).
8. **Show the invisible (PhET).** Velocity arrows, signed areas, tangents, component shadows — things a real experiment cannot show.
9. **Finish on the exam.** Every lesson ends with at least one question in Edexcel format, units included.
10. **Come back later.** Each lesson creates review items that return after 1, 3 and 7 days; spaced practice reliably beats massed practice. Mixed-topic practice only after topics are learned. (Review scheduling is built after the pilot.)

## 4. Lesson anatomy

A lesson is one idea split into **sessions of about 10 minutes**; a session is what the learner does in one sitting. Progress saves after every step.

```
Core (~10 min)           Hook: predict → build the idea (1–2 predicts / graph picks)
                         → Build the solution (worked example only after an error)
                         → Spot the error → one exam-format step → wrap-up
Exam workout (~10 min)   3–4 exam cards on this lesson's idea, marks shown
Tricky cases (~10 min)   harder cases, no worked examples (after the pilot)
```

| Session | Goal | Steps | In the pilot |
| --- | --- | --- | --- |
| Core | Intuition, then method | 6–8: hook `predict` (1) · `predict` / `graph-pick` that build the idea (1–2) · `build-solution` on a trap problem (1–2) · `spot-error` (1) · one exam-format step (1) · wrap-up: “You can now…” + two 1-tap questions | Yes |
| Exam workout | Prove it in exam format | 3–4 `exam-card` steps; numeric parts use the calculator; one card uses a context not seen in Core (transfer) | Yes |
| Tricky cases | Stretch | 4–6 Advanced steps: multi-step, unfamiliar contexts, “show that” | No |

The old chapters map onto sessions: *See it* and *Build it* are the Core session, *Exam it* is the Exam workout. The step counts are a first estimate and are tuned after the first full session is played on a phone.

Rules for the flow:

- The explanation **is** the playback: the answer plays on the scene with captions at key events. There are no separate explanation screens and no Continue buttons.
- The same scene carries the whole session; it changes configuration, not style, so the learner never re-learns the picture.
- No step has more than one new idea and one action.
- A caption must not give away a later question (for example, do not caption “a is still 9.81 m s⁻² at the top” before asking about it).
- The hook’s answer is revisited later in the session, closing the loop.

## 5. Step type catalogue

Six step types cover the first build; a session should use at least three of them so it never feels like a quiz.

| Type | What the learner does | Best for | Checking | Phone UI |
| --- | --- | --- | --- | --- |
| `predict` | Picks an outcome before seeing it. One attempt; the answer then plays on the scene, a wrong one as a ghost | Hooks, misconceptions | Exact option | 2–3 options in one row under the scene |
| `graph-pick` | Chooses the graph that matches a motion (or the motion that matches a graph) | Graph-as-picture, slope vs height | Exact option | One full-width graph at a time; tap to move between candidates. Never several small graphs |
| `build-solution` | Picks the relation, then fills it with values from the condition, **with signs**; the app solves and plays the result | The exam-level core: sign conventions, which SUVAT, which root | Relation valid for the knowns + each value and sign | A tray replaces the options row; may be its own view if it does not fit with the scene |
| `spot-error` | Taps the wrong line in a short worked solution | Classic mistakes | Exact line | 3–4 lines, each a 44 pt target |
| `numeric` | Enters a value and picks a unit, with a built-in calculator | Exam-format steps only | Value within tolerance + unit | Calculator view; layout decided on the first build |
| `exam-card` | Answers a full exam-style question (command word bold, marks shown) | Exam workout | Per part | A wrapper: each part (a), (b) is one of the types above |

**22–23 Nov 2026:** `build` was rebuilt for format v3 (section 1c): pure logic in `src/session/build.ts` (new), view `src/lesson/screens/BuildView.tsx`; `graph-pick`, `spot-error` and `exam-card` now exist as `graphPick`, `spotError`, `examCard`. **`numeric` is dropped by the owner's decision: the learner never types numbers.** The paragraph below describes the older build of 10 Nov. `build-solution` is built (type name `build` in `src/content/types.ts`, state machine in `src/session/build.ts`, view in `src/steps/BuildStepView.tsx`). Stages: pick the equation → fill the signed values into the equation itself (tap a box, then a chip) → choose the root or read the sign. The app solves. A wrong value is marked in its box and plays as a ghost (the motion the wrong numbers describe); all signs flipped is a note, not an error. Exam format (`exam` field): one attempt per part, a miss loses the mark and the part is corrected for the learner. Checked in the web version at 375×667; **not yet played on a phone**.

**Added later, when a lesson needs them:** free scene exploration, drag-to-target, graph sketching, tapping knowns in the text, ordering a reasoning chain. They were in the original list of twelve; several do not fit one phone screen as first specified.

Per-type rules: options are never “all of the above”; multiple-choice options must be distinguishable **without calculating** (sign, direction, ratio, which method); distractors come from the misconception bank; every step has a reduced-motion version; `numeric` tolerance is ±1% unless the step says otherwise.

## 6. Help on error and outcomes

There is one path. Help is reactive: it appears after a mistake, never before.

- **`predict` and `graph-pick`:** one attempt. The answer plays out (a wrong one as a ghost beside the real motion) and the verdict comes with a one-line reason.
- **`build-solution`, `spot-error`, `numeric`:** a wrong attempt plays as a ghost where possible and the wrong slot or line is highlighted (first level of help); a second wrong attempt shows the method step (second level); then the worked solution is shown and the learner gets the same type of problem again with new values.
- Whether help is also available on request (a Hint button) is an open question, decided on the first `build-solution` step on the phone.

**Outcomes recorded per step:** `independent` (first try, no help) · `assisted` (help or second try) · `revealed` (answer shown). A `predict` step can only be `independent` or `revealed`. A session counts as “done on your own” only if its exam-format steps are `independent`.

A novice path with example-first steps is not built. It returns only if pilot data shows learners stuck on the first problem.

## 7. Feedback

Feedback names the specific mistake and shows it on the scene; it never just says “wrong”.

**Correct answer:** the answer plays on the scene, compared with the most common mistake shown as a labelled ghost (for example “from rest”), so the right answer is at least as interesting to watch as a wrong one. One line of why, at most 110 characters.

**Wrong answer:** the learner’s answer plays as a ghost next to the real motion; the playback holds where they diverge and the gap is labelled. Feedback is written per option and tied to its misconception id: what is true and why, in one line.

**Where it appears:** in the fixed-height slot that held the question, so nothing on the screen moves when Check is pressed. The chosen and the correct option are marked with an icon, not colour alone. Captions on the scene are at most 80 characters. A test enforces both length limits.

**Playback must not answer later questions.** It stops before any event a following step asks about (for example the real landing time).

**Tone:** calm, direct, second person, no shame. No filler praise.

## 8. Visualization system

Every scene is assembled from a small set of parts driven by one model and one clock `t`, so the object, the graphs and the arrows can never disagree.

**Screen layout (top to bottom, one screen, no scrolling, checked at 375×667):** thin progress + close · the complete condition (up to 3 lines, always visible) · the view: scene **or** graph, one at a time, at least half the height · a fixed-height slot (question before Check, feedback after) · answers in one row or the build tray · one primary button (Check → disabled while playing → Next). No step title.

**Scene parts**

| Part | What it shows | Rules |
| --- | --- | --- |
| Track | Object on a 1D axis | Origin marked 0; positive direction arrow always visible; tick labels in metres |
| Strobe trail | Object positions at equal time steps | Spacing shows speed without numbers; ideal for hooks |
| Graph view | s–t, v–t or a–t, one at a time | A separate full-width view on the same clock as the scene, never beside it; axis ranges come from the playback, not constants; axes labelled with quantity and unit |
| Vector arrow | Velocity, acceleration, components | Starts at the point of application and moves with the object; length proportional to magnitude; label with symbol, value and unit |
| Signed area | Displacement under v–t | Above the axis filled, below hatched; running total shown as a number with sign |
| Tangent tool | Gradient at a point | Draggable along the curve; shows rise/run triangle |
| Component shadows | Projectile x and y motion | Shadow dots on both axes move with the object |

**Colour semantics (fixed in every lesson, values in `src/theme/tokens.ts`):** velocity = blue (`vel`) · acceleration = orange (`acc`) · events, gaps and captions = teal (`event`) · the learner’s ghost = dashed (`ghost`) · correct = green and incorrect = red, each with an icon and text. A token for displacement and signed area is added when the first graph-area scene needs it. Label text uses the `*Text` tokens, which pass 4.5:1 (checked by a test). Avoid grey as a main colour.

**Motion rules**

- Physics motion follows the model in real time (no easing), at the same speed on 60, 90 and 120 Hz screens (tested). If a motion is slowed, the scene says so (“× 0.5”).
- Playback runs by itself and holds for about 1.7 s at each key event with a caption. Tap the scene to pause; one small replay button; after playback, drag on the scene to scrub.
- One object in focus, drawn in real screen points (not a scaled-down picture), fixed world frame.
- Before Check the scene shows only the setup.
- Reduced motion: playback jumps from event to event instead of animating.

**Never:** decorative wobble, toy-car clip art, mascots, more than one moving thing that is not the subject, legends far from what they label.

## 9. Exam alignment

Every lesson maps to numbered statements of the official Edexcel IAL Physics specification (Issue 3) and ends in Edexcel question format.

**Spec statements for the Kinematics module** (Unit 1, Mechanics; numbering as in the specification):

| Spec | Statement (short) | Lessons |
| --- | --- | --- |
| 1 | Use the equations for uniformly accelerated motion in one dimension | L3, L4, L5 |
| 2 | Draw and interpret displacement–time, velocity–time and acceleration–time graphs | L2, L4 |
| 3 | Quantities from slopes and areas of graphs, incl. non-uniform acceleration | L2 |
| 4 | Scalar and vector quantities, with examples | L1 |
| 5 | Resolve a vector into two perpendicular components (drawing and calculation) | L5 |
| 6 | Resultant of two coplanar vectors (any angle by drawing; right angles by calculation) | L1, L5 |
| 7 | Independence of vertical and horizontal motion of a projectile | L5 |
| 11 | Core Practical 1: acceleration of a freely falling object | L4 |

**Assessment objectives:** Unit 1 is weighted roughly equally between AO1 (knowledge and understanding) and AO2(a) (application in familiar and unfamiliar contexts), with a smaller AO2(b) share (analysis and judgement). So each lesson needs both a “know it” step and an “apply it to something new” step.

**Exam conventions we copy:**

- Command word in bold at the start of the task: **Calculate**, **Determine**, **Show that**, **Explain**, **State**, **Sketch**.
- Marks in brackets after each part: (2), (3).
- SI units required on numeric answers; prefixes allowed (km, ms).
- Significant figures: answers given to the precision of the data (usually 2–3 s.f.); taught in Explain, accepted within tolerance.
- **Show that** parts give the target value; the learner sets up the method (`choose-relation` + `build-equation`), and the app shows the result to one more s.f. than the target.
- **Explain** parts become `order-reasoning` chains whose steps mirror typical mark-scheme points.
- g = 9.81 m s⁻² unless the question says otherwise.

**Originality:** past papers set the format and level only. Never copy question text, diagrams or numbers from Pearson papers.

Sources: [Edexcel IAL Physics specification, Issue 3](https://insworld.edu.sg/wp-content/uploads/2024/02/IAL-Physics.pdf) (pp. 12–17, 42–43); [Pearson IAL Physics (2018) page](https://qualifications.pearson.com/en/qualifications/edexcel-international-advanced-levels/physics-2018.html).

## 10. Content writing rules

Short, concrete, conversational English that a B2 reader understands on first read.

- **Length:** step title ≤ 8 words; prompt ≤ 35 words; feedback ≤ 25 words; concept card ≤ 3 sentences.
- **Voice:** second person, present tense, active (“Drag the line until…”). No “It can be seen that…”.
- **Terms:** introduce a term the moment it is shown on the scene; bold it once; use exactly that word afterwards (“displacement”, never also “position change”).
- **Symbols:** use exam symbols — s, u, v, a, t; units as m s⁻¹, m s⁻².
- **Numbers:** realistic and clean enough to reason about, never trivial (Intermediate steps avoid all-integer one-step answers). Answers computed by `src/physics/`.
- **Contexts:** real, varied, adult — cyclists, lifts, trains, sprinters, drones, phones dropped from a balcony. No cartoon contexts.
- **Distractors:** each wrong option is a real misconception (bank id in the spec) and plausible at a glance.
- **Accessibility:** no meaning by colour alone; every scene has a one-sentence text description for screen readers.

## 11. Review system

**Built after the pilot.** Each lesson produces 4–6 review items that come back after about 1, 3 and 7 days in a short Review session of 3–5 questions on the home screen.

- **Item sources:** the hook (re-asked with new numbers), the exam step, every step that ended `assisted` or `revealed`, and the transfer step.
- **Item format:** short — `predict`, `graph-pick`, `build-solution`; no long steps. Numbers and contexts vary from the lesson so it is retrieval, not recognition.
- **Scheduling:** correct first try → next interval (1 → 3 → 7 → 21 days); wrong → back to 1 day plus a link to the relevant lesson screen.
- **Session:** 3–5 items, about 2–3 minutes, mixed across learned topics only (interleaving after first learning, not during it).
- **Honesty:** progress shows “reviewed on time” counts, never an invented mastery percentage.

## 12. Misconception bank — Kinematics

Every lesson targets at least one id below; every distractor and wrong-answer feedback cites one.

| Id | Misconception | How it shows up | Scene that breaks it |
| --- | --- | --- | --- |
| K-GRAPH-PICTURE | Graph is a picture of the path | Draws a “hill” for a car going up a hill | Same motion in the scene view, then in the graph view: the shapes differ |
| K-SLOPE-HEIGHT | Confuses slope with height | Reads velocity off the height of an s–t graph | Tangent tool on the s–t view, then the v–t view |
| K-POINT-INTERVAL | Uses a single point instead of an interval | Average velocity from one reading | Two cursors marking the interval |
| K-AREA-SIGN | Area below the axis counted as positive | Displacement too large after reversing | Signed area with running total |
| K-DIST-DISP | Distance = displacement | 800 m path called 800 m displacement | Strobe trail on a round trip |
| K-SPEED-VEL | Speed and velocity interchangeable | Ignores direction/sign | Velocity arrow flipping direction |
| K-SIGN-CONV | Inconsistent sign convention | g taken positive while upwards is positive | Positive-direction arrow on the track; sign check card |
| K-TOP-ZERO-A | Acceleration is zero at the top | “a = 0 when v = 0” | v–t straight line crossing zero; a–t constant |
| K-ACC-DIR | Acceleration points the way of motion | Braking car given positive a | Arrows: v right, a left |
| K-SUVAT-ANY | SUVAT used when acceleration isn’t constant | Applies v = u + at to a curved v–t | Non-uniform v–t with a “constant a?” check |
| K-SUVAT-PICK | Picks an equation containing an unknown that isn’t needed | Uses equation with t when t isn’t given | `build-solution`: a relation with a variable that is neither known nor wanted cannot be solved |
| K-PROJ-HORIZ-A | Horizontal velocity changes in flight | Thinks the ball slows horizontally | Component shadows: x shadow moves evenly |
| K-PROJ-TIME | Horizontal speed changes fall time | “The launched ball lands later” | Dropped vs launched ball, same instant |
| K-PROJ-TOP-V | Velocity is zero at the top of a projectile | v = 0 at max height | Velocity arrow stays horizontal at the top |
| K-SCALAR-VEC | Treats vectors like scalars when adding | 3 + 4 = 7 for perpendicular displacements | Tip-to-tail drag with live resultant |
| K-RELEASE-REST | A released object starts from rest | Takes u = 0 for a package let go from a moving drone | Ghost dropped from rest next to the real flight |
| K-ROOT-PICK | Takes the wrong root of a quadratic | Keeps t < 0, or does not say why one root is rejected | The equation offered two times; the negative one is before the release |
| K-HIDDEN-KNOWN | Misses a value hidden in the words | "Stops", "from rest", "dropped" not read as v = 0 or u = 0 | The list of s, u, v, a, t beside the equations: the hidden one is filled in |
| K-BRAKE-LINEAR | Braking distance grows in step with speed | "Twice as fast, twice as far to stop" | Two cars braking side by side: 9.0 m and 36.0 m; the v–t triangle cut into four |
| K-V-DISTANCE | Speed falls evenly with distance | "A quarter of the way, a quarter of the speed gone" | Marks on the road every second: 20 m, 12 m, 4 m |

Sources: [Beichner (1994), kinematics graphs](https://moodle2.units.it/pluginfile.php/732257/mod_resource/content/1/Testing%20student%20understanding%20kinematics%20graphs.pdf); [Planinic et al. (2012)](https://www.bib.irb.hr/452519).

## 12b. Misconception bank — Forces

| Id | Misconception | How it shows up | Scene that breaks it |
| --- | --- | --- | --- |
| F-N-EQUALS-W | The floor always pushes with the weight | N = 392 N for a crate pulled by a rope at 30° | The crate's diagram: N + 60.0 N = 392 N, so N = 332 N |
| F-MOTION-FORCE | A moving body needs a forward force | "The force of the pull" still on the crate after Rose lets go; "the force of the throw" on a rising ball | Rose lets go: nothing touches the front, the crate slows (friction only) |
| F-BY-NOT-ON | A force the body exerts is drawn on its own diagram | The crate's push on the floor added to the crate | P drawn on the floor, where it acts |
| F-FRICTION-WHOLE | Friction at steady speed equals the whole pull, or is zero "because it moves" | 120 N or 0 N instead of 104 N | The rope split: only the forward part balances friction |
| F-FBD-MOTION | The diagram shows which way a body moves | Resultant to the left, so "it moves left" | Box on ice: the diagram gives the acceleration only |
| F-SMOOTH-DIR | A smooth surface pushes along the body or at right angles to it | The wall pushes along or across the ladder | Ladder on a smooth wall: the push is at right angles to the wall |
| F-APPLIED-NOT-RESULTANT | The applied force goes into F = ma | a = 150 / 40 = 3.75 m s⁻² with 100 N of friction | The crate's diagram lists ΣF = 50 N; a = 1.25 m s⁻² |
| F-PUSH-LINEAR | Twice the push, twice the acceleration, even with friction | 2.50 m s⁻² for the 300 N pull | ΣF goes 50 N → 200 N, a ×4 (the explore slider) |
| F-MASS-WEIGHT | Divides by the weight, or thinks the mass shrinks on the Moon | 0.127 m s⁻²; 7.57 m s⁻² on the Moon | Same 40 kg on the Moon: same a for the same ΣF |
| F-STRING-WEIGHT | The string pulls with the whole hanging weight while it accelerates | T = 1.96 N instead of 1.57 N | Forces on the hanging mass: T shorter than W, or it could not speed up |
| F-PART-MASS | The force accelerates only part of a joined system | 2.45 m s⁻² (trolley only); the tow bar takes the whole drive | The lab: the weight moves 1.00 kg in all |
| F-WEIGHT-FORGOT | Leaves the weight out of a vertical ΣF | Rocket at lift-off: a = thrust / m | ΣF = thrust − mg |
| F-SAME-FALL | Everything falls at the same rate, air or not | Four stacked cake cases "also fall at 1.20 m s⁻¹" | Two lanes in still air: the stack's air streams by faster, 2.40 m s⁻¹ |
| F-DRAG-LINEAR | Drag grows in step with speed | Four times the weight → four times the terminal velocity | Drag ∝ v²: 2² = 4 |
| F-START-SLOW | At the start of a fall a < g, or a = 0 "because v = 0" | The skydiver's first instant | v = 0, no drag yet: only W, a = g |
| F-TERMINAL-NO-FORCE | At terminal velocity no forces act, or drag beats the weight | "Nothing acts at a steady 50 m s⁻¹" | W and D drawn equal |
| F-CHUTE-UP | The parachute lifts her, or the resultant points down because she moves down | Slowing from 50 to 6.0 m s⁻¹ | v–t falls while she still falls: a and ΣF point up |

## 12c. Misconception bank — Momentum and moments

| Id | Misconception | How it shows up | Scene that breaks it |
| --- | --- | --- | --- |
| P-SCALAR | Momentum treated as a scalar, signs dropped | A bounce from +1.20 to −0.80 gives "Δp = 0.40" | The momentum line: the Δp arrow runs from +1.20 through 0 to −0.80 |
| P-STOP-MOST | Stopping dead is the biggest change in momentum | "B changed most: it lost all its momentum" | Explore: the bounce speed slider, Δp from −1.20 (stop) to −2.40 (full bounce) |
| P-SPEED-ONLY | The faster body has more momentum | A cricket ball at 35 m s⁻¹ "beats" a bowling ball at 1.2 m s⁻¹ | Momentum arrows to one scale: 5.60 against 6.00 |
| P-TOTAL-SIZES | A total momentum adds sizes, whatever the directions | Two trolleys heading at each other: 2.40 kg m s⁻¹ | Equal and opposite momentum arrows; Σp = 0 |
| P-UNIT | Momentum in N, or worked out as m ÷ v | 1.20 N; 0.533 kg m s⁻¹ | The unit card: kg m s⁻¹ |
| P-WINNER | After a head-on crash the joined pair goes the way of the faster (or the heavier) body | "A is faster, so they move right" | The momentum line: A's +1.20 and C's −1.20 cancel; the stuck pair stops dead |
| P-SPEED-KEPT | Speed, not momentum, is shared out: the pair keeps the first speed, or the speeds are averaged | 0.25 m s⁻¹ (speeds averaged); C "takes" A's 1.5 m s⁻¹ | Explore: B's mass slider, the speed after changes, Σp stays put |
| P-ONE-MASS | The total momentum is divided by one body's mass, not by the mass that moves after | 1.50 m s⁻¹ for two stuck trolleys; 0.146 vs 0.150 for the astronaut | The stuck pair labelled with one velocity over both trolleys |
| P-SAME-SPEED-APART | Bodies pushed apart from rest move off at the same speed | C at 0.90 m s⁻¹ like A | The momentum line after the spring: equal and opposite arrows, and the lighter trolley moves off faster |
| P-ALWAYS | A single body's momentum is "always conserved", even with an outside force on it | A trolley slowing on a ramp "keeps its momentum" | The external-force card; a falling ball gains momentum from its weight |
| M-POINT | The distance to the point where the force acts, not the perpendicular distance to its line of action | Mia's angled pull at the end of a 0.30 m spanner: 12.0 N m; the sign on a 2.0 m pole: 100 N m | The line of action, dashed, and the perpendicular from the pivot with a right-angle mark: x = 15 cm |
| M-TRIG | The wrong side of the triangle: cos for sin, or the height for the horizontal | 10.4 N m for Mia; 50.0 N m for the sign | Explore: the angle slider, x = 0.30 sin θ from 0 to 30 cm |
| M-THROUGH | A force along the lever "pulls hardest"; a force through the pivot has a moment | "At 0° all 40 N works on the spanner" | Explore at 0°: the line of action runs through the nut, "x = 0" |
| M-UNIT | Distance left in cm, force ÷ distance, or the unit N (or J) | 800 N m, 200 N m, 8.0 N for Leo | The moment card: force × distance in metres, unit N m |
| M-BIG-FORCE | The bigger force always has the bigger moment | The bar turns towards the 50 N load | The bar after Check: 15.0 N m against 10.0 N m |
| M-SENSE | Moments added whatever their sense | 25.0 N m for the bar | Two turning arcs, opposite ways, and "resultant 5.0 N m anticlockwise" |
| M-CANCEL | Equal and opposite forces cannot turn a body | Two hands on a steering wheel: "zero" | Skill check "wheel": the forces cancel, the moments add |
| B-EQUAL-WEIGHT | A body that balances has equal weights either side of the support | The broom cut at its balance point: "4.0 N each" | The pieces' weights at their centres of gravity, 0.15 m and 0.45 m from the cut: 6.0 N and 2.0 N |
| B-INVERSE | The ratio turned upside down: the heavier person sits further out | Ben "at 2.1 m"; Zoe "1200 N" | Explore: Ben's distance slider, the plank tips his way past 1.2 m |
| B-SAME-SIDE | A second load on the same side is forgotten, or its moment subtracted | Ben at 1.20 m or 1.05 m with Ana's box down | The two anticlockwise moments added in the totals: 540 N m |
| B-SELF-WEIGHT | The beam's own weight is ignored, put at the support, or at the middle of the longer part | The right trestle 150 N, the left 350 N | Tap the centre of gravity: the beam's weight from its middle, with the mark |
| B-END | Distances measured from the end of the beam, not from the pivot | Zoe 900 N (1.5 m from the end) | Dimensions drawn from the pivot |
| B-SHARED | Two supports share a load equally wherever it stands | Each trestle 400 N | The pushes as arrows: 550 N and 250 N |
| B-ONE-POINT | Moments balance only about the real pivot | "Moments about a point where no force acts: nothing useful" | Skill check "any": the resultant moment is zero about every point |

## 12d. Misconception bank — Energy

| Id | Misconception | How it shows up | Scene that breaks it |
| --- | --- | --- | --- |
| W-EFFORT | Holding or carrying a load is work, because it is tiring | Nadia carrying her suitcase 30 m: 4410 J | The platform: her force straight up, a right-angle mark against the motion, ΔW = 0 J |
| W-RESULTANT | At a steady speed (no resultant force) no work is done | The mover's push: 0 J | The mover: her push and the friction balance, and her push still moves the box 6.0 m: 900 J |
| W-WHOLE | The whole force is used, not its part along the motion | Omar 1200 J; the mower 1500 J | Explore: the handle's angle, the forward part shrinks, ΔW = 40 × 30 × cos θ |
| W-TRIG | sin for cos | The mower 964 J; the ramp push 360 N (mg cos θ) | The split force: the part along the motion is next to the angle |
| W-WEIGHT | The weight times any distance: sideways, or along a slope | The mover 2350 J; the stairs 2590 J or 3240 J | Gravity acts straight down: only the height counts |
| W-RAMP | A longer ramp, with its smaller push, needs less work | "the 4.0 m ramp is easier: less work" | Explore: the ramp's length, push × length stays 471 J, the same as the lift |
| W-UNIT | Force ÷ distance, or the mass for the weight | The mover 25.0 J; the stairs 198 J | ΔW = FΔs in newtons and metres: joules |
| W-STORED | Work done against friction is stored in the body | "60 J stored in the box" | The energy card: work done is energy transferred, here by heating the box and the floor |
| E-LINEAR | Kinetic energy grows in step with speed: every 10 m s⁻¹ costs the same | The car: "60.0 kJ, then 60.0 kJ" | Explore: the energy square of side v; doubling the side makes four squares |
| E-FINAL | The energy for a stage is the kinetic energy at its end, not the change | The car's second stage: 240 kJ | The square at 20 m s⁻¹: the 60.0 kJ square inside, the 180 kJ band around it |
| E-HALF | The ½ forgotten in ½mv², or put into mgΔh | The car at 10 m s⁻¹: 120 kJ; the car park 53.0 kJ | Where ½mv² comes from: FΔs with v² = 2aΔs |
| E-MOMENTUM | mv used for the kinetic energy; equal energies give speeds in the inverse ratio of the masses | 12.0 kJ for the car; trolley B at 0.960 m s⁻¹ | Ek = ½mv²: the speed is squared, the mass is not |
| E-ROOT | The square root forgotten when finding a speed from Ek | The tennis ball at 2410 m s⁻¹ | v = √(2Ek ÷ m) |
| E-MASS-HEIGHT | A heavier body at the same speed needs a different height to hold the same energy | The van "10.2 m" or "40.8 m" | mgh = ½mv²: m on both sides, h = v² ÷ 2g = 20.4 m for any mass |
| C-DIRECTION | The direction of a throw changes the landing speed: down is fastest, up "uses up" energy | The cliff: "C fastest, A slowest" | The three stones at the sea: three equal arrows, A's and C's the same; Ek = ½mv² has no direction |
| C-ADD-SPEED | Speeds added instead of energies | The cliff: 12 + 19.8 = 31.8 m s⁻¹ | ½mv² = ½mu² + mgΔh: energies add, so v² = u² + 2gΔh |
| C-START | The starting kinetic energy left out | The cliff 19.8 m s⁻¹; the cyclist 2.66 kJ | The energy column of stone A starts with Ek on top of Ep |
| C-TOTAL | The total energy changes during a flight: biggest at the top, or falling as the body slows | The explore question on stone A | Explore: the column's top stays on the 107 J line all the way |
| C-LOST | The energy taken by friction is Ek, Ep or their sum, not their difference | The slide: 200 J, 613 J or 813 J | The two bars: Ep lost on top, Ek and heating below, the same length |
| C-HEIGHT-DIST | Work against friction divided by the height, not the distance moved along the slide | The slide: 165 N | Friction acts along the chute; the length is drawn along it |
| C-PATH | With friction the path still does not matter | "The same speed: only the height counts" on a longer slide | Explore: the slide's length; the heating part grows, Ek shrinks |
| P-NOT-RATE | The work or energy given as the power, not divided by the time, or multiplied by it | The winch 9.42 kW or 113 kW; the stairs 2.74 kW | Power is energy per second: the winch's 9420 J spread over 12 s |
| P-STEADY | At a steady speed there is no resultant force, so no work and no power is needed | Kira: 0 J each second; "the same 54.0 W at 12 m s⁻¹"; the car's resistance 0 N | The ride: D and F balance, yet the posts go by: her push moves 6.0 m every second |
| P-ONE-FACTOR | When the speed doubles only one factor of P = Dv is changed | Kira at 12 m s⁻¹: 108 W (speed only) or 216 W (force only) | Explore: the speed slider, D grows as v²; the posts come twice as fast |
| P-F-V | Force and speed divided or multiplied the wrong way | 1.50 J each second; the car 750 kN; the e-bike 1.92 kN | P = Fv: the work done in one second, force × distance per second |
| EFF-UPSIDE | Efficiency upside down: input ÷ useful output, more than 100 % | The winch 153 % | The power flow: the useful band is narrower than the input band |
| EFF-WASTED | The wasted share given as the efficiency | The winch 34.6 % | The power flow: heating bends away, useful goes on to the load |
| EFF-DIRECTION | Multiplying by the efficiency where the input is wanted, or dividing where the output is | The motor 589 J; the e-bike 37.5 N or 46.9 N | Input is always the biggest number: useful = efficiency × input |

## 12e. Misconception bank — Fluids

| Id | Misconception | How it shows up | Scene that breaks it |
| --- | --- | --- | --- |
| D-UPSIDE | ρ = m ÷ V turned the wrong way round | The steel block 6080 m³ (m × ρ) or 1.00 × 10⁴ m³ (ρ ÷ m); the classroom's air 120 kg or 0.00833 kg | The displacement can: 0.78 kg of steel pushes out only 100 cm³ |
| D-UNITS | g cm⁻³ mixed with kg and m³, or 1 kg m⁻³ for water | The block 0.100 m³; the boat 0.780 m³ | The density card: 1 g cm⁻³ = 1000 kg m⁻³, 1 cm³ = 10⁻⁶ m³ |
| U-BODY | The body's own weight or density used for the upthrust | The block 7.65 N; the balloon 0.0212 N (helium) | The overflow in the cylinder: the upthrust is the weight of that water |
| U-MASS | The mass of the fluid displaced given as the upthrust | The block 0.100 N; the balloon 0.0144 N | 100 cm³ of water is 0.100 kg, weighing 0.981 N |
| U-DEPTH | A body fully under the surface gets more upthrust the deeper it goes | "the reading keeps falling" | Explore: the depth slider; once the block is under, no more water comes out and the reading stays 6.67 N |
| F-VOLUME | A floating body (or its load) displaces its own volume, not its own weight of fluid | The block on board: 100 cm³; the level "rises 0.20 cm" | The boat sits lower by 780 cm³: it must hold up 0.78 kg more |
| F-SAME | The same things are in the tank, so the level stays the same | The puzzle: "it stays the same" | The drop played by the model: the boat rises, the level falls 1.36 cm |
| F-FULL | Upthrust = weight means a floating body is fully under the surface | The ice 1.00 × 10⁻³ m³ | The boat: most of it stands above the water once the block is off |
| W-READING | The reading in water used as the body's weight | The stone 1500 kg m⁻³ | The newtonmeter: 7.65 N in air, 6.67 N in water; the difference is the upthrust |
| V-SIZE-LINEAR | Twice as wide, twice as fast (or twice as heavy) | The big ball 2.02 cm s⁻¹; "twice as heavy" | The two balls magnified: volume ∝ r³, 8 times the weight |
| V-DRAG-SIZE | The drag at a given speed does not depend on the size of the ball | The big ball 8.09 cm s⁻¹ | F = 6πηrv: twice the r, twice the drag at the same speed, so 4 times the speed is enough |
| V-NO-UPTHRUST | The upthrust left out of the balance at terminal velocity | η 1.68 Pa s; the glass bead 0.324 cm s⁻¹; castor oil 1.13 Pa s | The magnified ball: U and F stacked, together as long as W |
| V-DIAMETER | The diameter put in for r | η 0.705 Pa s; castor oil 3.95 Pa s | The Stokes' law card: r is the radius |
| V-UNITS | cm s⁻¹ or mm left unconverted | η 0.0141 Pa s | v = 0.100 m ÷ 9.89 s |
| V-ANY | Stokes' law used for any body at any speed | A 2.0 cm ball in water | The flow figure: in water the ball leaves eddies behind it |
| V-FIXED | Viscosity is fixed for a liquid, or warming makes it thicker | "No change at 30 °C" | Explore: the temperature slider, η 3.90 → 0.284 Pa s, the ball speeds up |
| V-DRAG-UP | Drag always acts upwards | The rising bubble: W = U + F | The drag acts against the motion: down on a rising bubble |

## 12f. Misconception bank — Materials

| Id | Misconception | How it shows up | Scene that breaks it |
| --- | --- | --- | --- |
| H-LENGTH | The length used for Δx instead of the extension | k 18.8 N m⁻¹ (3.0 ÷ 0.160); the launcher 20.0 N; two readings 22.2 N m⁻¹ | The ruler: the dashed line where the end was with no load, Δx from there |
| H-CM | Δx left in cm, so k comes out 100 times too small (or F too big) | k 0.500 N m⁻¹; the launcher 1200 N | The law card: k in N m⁻¹, Δx in metres |
| H-UPSIDE | k = Δx ÷ F | k 0.0200 N m⁻¹ | The graph: k is the gradient, force per metre |
| H-ONE-LOAD | One load ÷ the change in length, instead of ΔF ÷ ΔL | Two readings 66.7 N m⁻¹ | ΔF = kΔx: both changes |
| H-MATERIAL | Stiffness belongs to the material: the same steel, the same k | The half "50 N m⁻¹"; P and Q "equally stiff" | The paint mark: each half carries 3.0 N and stretches 3.0 cm |
| H-SHARE | The load is shared along a hanging spring, each half carries half | The pull 1.5 N; the half stretches 1.5 cm | The bottom half and the weight at rest: T = W = 3.0 N |
| H-SOFTER | A shorter spring is less stiff (or stretches more) | The half 25.0 N m⁻¹ or 12.0 cm; line D | Line B: twice as steep as C |
| Y-RADIUS | The diameter put in for the radius in A = πr² | Stress in A 7.64 × 10⁷ Pa; the lab wire 5.09 × 10¹⁰ Pa | The cross-section to scale: d across, r = d ÷ 2 |
| Y-PI | The π forgotten in the area | Stress 9.60 × 10⁸ Pa | A = πd² ÷ 4 under the cross-sections |
| Y-MM | mm² (or MPa) left unconverted | 306 Pa; the lab 2.04 × 10⁵ Pa; 3.57 μm; E 2.10 × 10⁵ Pa | 1 mm² = 10⁻⁶ m², 1 MPa = 10⁶ Pa |
| Y-STRAIN-DX | Strain is the extension, or mixes mm with m, or is turned upside down | 2.18 × 10⁻³; 1.46; 687 | The strain card: ε = Δx ÷ L, every metre stretches 1.46 mm |
| Y-INVERT | E turned upside down or multiplied | 4.76 × 10⁻¹² Pa; 4.45 × 10⁵ Pa; the rod 1.43 × 10⁻¹¹ Pa | The stress–strain graph: E is the gradient, stress per strain |
| Y-WIDTH | Width and length cancel, or only one of them counts | B "the same" (2.18 mm); B 4.37 mm (length only); 0.55 mm | The cross-sections to scale: twice as wide, 4 times the area |
| Y-MATERIAL-K | The stiffness k belongs to the material, or E changes with the size | The cut wire: "the extension and k stay the same"; explore "k" | The stress–strain graph gradient is E; k = EA ÷ L changes with the wire |
| Y-LONG-THIN | A long thin wire has a smaller E, or needs no strain measurement | The lab question | The rig: Δx = FL ÷ (AE), a long thin wire stretches more per newton |
| Y-NO-LENGTH | The length left out of FL ÷ (AE), or of E = kL ÷ A, or divided | The lab 1.27 × 10¹¹ Pa; the rod 2.38 mm or 1.59 mm | The force–extension plot: k = EA ÷ L |
| Y-D-SQUARED | A diameter error counts once, not twice, in E | 2 % too small instead of 4 % | A ∝ d² |
| Y-UNIT | E in N m⁻¹ (or N) | The rod 7.00 × 10¹⁰ N m⁻¹ | σ = F ÷ A in N m⁻² = Pa; strain has no unit |
| G-RETURN | Past the elastic limit the wire still springs back to its original length | The puzzle: "none left"; the explore | The unloading line ends on the axis at the permanent strain, not at 0 |
| G-RETRACE | The wire comes back along the same curve | The explore: "back along the same curve" | The dashed unloading line, parallel to the straight part, slope E |
| G-WHOLE | All the strain stays, or the springy part is the permanent part | 5.0 × 10⁻³ or 2.0 × 10⁻³ left; 7.50 mm or 3.00 mm longer; the Skill check 8.0 mm or 5.0 mm | The brackets under the axis: σ ÷ E springs back, the rest stays |
| G-LP-EL | The limit of proportionality and the elastic limit are the same point, or the yield point is the elastic limit | Tap P or Y for the elastic limit | P: the line stops being straight; E: the last point it springs back from; Y: the wire gives |
| G-UTS-BREAK | The ultimate tensile stress is the breaking point, or the stress where it yields | Tap B or Y for the greatest stress | The stress peaks at U and falls before B |
| G-BRITTLE-WEAK | Brittle means weak, or "breaks soon after the elastic limit" is ductile | The Skill check ductile question; curve C tapped as brittle | Curve B: straight almost to the break, no plastic region |
| G-FORCE-STRESS | The breaking force is the same for a thicker wire of the same material | P 170 N, Q "170 N" | The same breaking stress, 4 times the area: 680 N |
| G-MM-SLIP | d for r, no π, or mm² unconverted in the largest load | 684 N; 218 N; 1.71 × 10⁸ N | A = πd² ÷ 4, in m² |
| S-LINEAR | Stored energy grows in step with the extension | The launcher at 6.0 cm: "twice as much", 0.36 J; the second 2.0 cm "the same" | The explore: the triangle twice as wide and twice as tall |
| S-NO-HALF | The full force times the extension, as if the force were F all the way | 0.36 J; 1.4 J; the wire 0.13 J | The force grows from 0: the area is a triangle, ½FΔx |
| S-CM | Δx left in cm or mm | 18 J; 900 J; the wire 66 J | The energy card: Δx in metres |
| S-NO-SQUARE | ½kΔx with the extension not squared | The 50 N m⁻¹ spring 1.5 J | ½kΔx² = ½FΔx with F = kΔx |
| S-FINAL | The energy added by a stretch is the energy at its end, or the same for every centimetre | The second 2.0 cm "4 times" or "the same" | Energy ∝ Δx²: 4 − 1 = 3 |
| S-STIFF-MORE | The stiffer spring always stores more | Same 12 N on A and B: "B" | Two triangles: B half as wide, A stores 0.18 J against 0.090 J |
| S-TRIANGLE-ANY | ½FΔx used for a curved graph, or the gradient taken for the energy | The rubber band | The shaded area under the curve on squared paper |

## 12g. Shared mistakes, and tagging the wrong answers

These slips turn up in many topics, so they have one id everywhere (that is how the memory model sees a pattern across lessons). Sign slips use K-SIGN-CONV and mass-for-weight uses F-MASS-WEIGHT in every topic, for the same reason.

| Id | Misconception | How it shows up |
| --- | --- | --- |
| X-TRIG | sin for cos, or the angle taken from the wrong line | A component, a moment arm, work at an angle |
| X-RADIUS | Diameter for radius, or the other way round | A = πr², Stokes’ law, a lap's diameter |
| X-UNITS | A prefix or unit left unconverted | cm or mm as m, grams as kg, MPa as Pa |
| X-HALF | The ½ forgotten | ½mv², ½FΔx |
| X-ROOT | A square or a square root missed | v² given as v |
| F-PAIR | A third-law pair mixed up with two balanced forces | The floor's push and your weight "are a pair" |

**Every new lesson:** add a line per question to `src/content/mistakes.ts` for the wrong answers that plainly show a mistake from these banks, and a name in `MISTAKE_NAMES` (`src/practice/memory.ts`) for any new id. `memory.test.ts` checks every line.

## 13. Lesson spec template

Every lesson is written in this shape first (reviewable by Egor), then translated 1:1 into typed content in `src/content/`.

```yaml
lesson:
  id: kin-04-up-stop-down
  number: L4
  title: Up, stop, down                  # ≤ 6 words
  idea: "At the top v = 0 but a is still −g; one sign convention carries the whole motion."
  spec: [1, 2, 11]                       # spec statement numbers (section 9)
  misconceptions: [K-TOP-ZERO-A, K-SIGN-CONV]
  trapProblem: "…"                       # the exam-level problem, chosen by Egor
  youCanNow:
    - "Solve up-and-down motion with one sign convention"

sessions:
  - id: core                             # ~10 min, 6–8 steps
    steps:
      - id: hook
        type: predict
        condition: "…"                   # complete, ≤ 3 lines, givens with units
        question: "…"
        scene: { type: vertical, params: {...} }
        options:                         # distinguishable without calculating
          - { id: up, label: "…", correct: true, feedback: "…" }
          - { id: zero, label: "…", misconception: K-…, feedback: "…" }
        playback: from the model         # events, captions, where it stops
      - { id: build, type: build-solution, … , workedSolution: … }
      - { id: error, type: spot-error, … }
      - { id: exam, type: exam-card, marks: 3, … }
  - id: exam                             # ~10 min, 3–4 exam cards
    steps: [ exam-card, exam-card, exam-card ]
  - id: tricky                           # after the pilot
    steps: [ … ]

review:                                  # after the pilot; 4–6 items, varied numbers
  - { from: hook, vary: [numbers, context] }
```

Required per step: `id`, `type`, `condition`, `question`, the answer (computed from `src/physics/`, never typed), `feedback` per wrong option with a misconception id, scene config. For `build-solution`, `spot-error` and `numeric`: the two levels of help and a worked solution. Optional: `marks` (exam steps), `tolerance`.

## 14. Worked example — L2 “Read motion from a graph”

> **Outdated — do not copy.** This section predates the decisions in 1a. It still has two paths, three chapters in one 14-minute sitting, a track with linked graph panels on one screen, and answers that need mental arithmetic (A1: 72 / 96 / 0 / 48 m). The numbers themselves are verified. It will be rewritten when L2 is built; until then the reference is the first built lesson (L4) and the template in section 13.

This is the reference lesson: about 14 minutes, 15–17 screens per path, spec 2 and 3, targeting K-SLOPE-HEIGHT, K-AREA-SIGN, K-GRAPH-PICTURE and K-SUVAT-ANY. All numbers below are checked; in code they come from `src/physics/`.

**Idea:** slope of v–t is acceleration; signed area under v–t is displacement. **Scene:** Motion Lab — a rider on a straight path (track + strobe trail) above linked v–t and s–t panels with one time cursor.

### Chapter A — See it (~4 min)

| # | Type | Content | Visual | Answer / feedback |
| --- | --- | --- | --- | --- |
| A1 | `predict` | v–t: 0 → 8 m s⁻¹ in 4 s, steady 8 m s⁻¹ for 6 s, 8 → 0 in 2 s. “How far from the start is the rider at 12 s?” | Only the v–t graph; track hidden until Check | **72 m** ✓ · 96 m (max speed × 12 s, K-POINT-INTERVAL) · 0 m (“graph ends at zero”, K-GRAPH-PICTURE) · 48 m (steady part only) |
| A2 | `scene-explore` | “Drag the time cursor. Watch the shaded area and the rider.” | Area fills behind the cursor; running total “s = … m”; rider moves on the track | Gate: cursor reaches 12 s. Areas: 16 + 48 + 8 = 72 m |
| A3 | `scene-explore` | “Now watch the slope readout.” | Tangent triangle rides the cursor; readout a = 2, 0, −4 m s⁻² | Gate: visit all three segments |
| A4 | concept card | “Slope of v–t = acceleration. Area under v–t = displacement. Remember your prediction?” | The three areas pulse in turn with their values | — |

### Chapter B — Build it (~5–6 min)

Novice path

| # | Type | Content | Answer |
| --- | --- | --- | --- |
| B1n | worked example | v–t: 0 → 6 m s⁻¹ in 3 s, then 6 m s⁻¹ for 5 s. Area split into triangle + rectangle, animated step by step | ½ × 3 × 6 = 9 m; 6 × 5 = 30 m; **39 m** |
| B2n | faded (`build-equation`) | v–t: 2 → 10 m s⁻¹ in 4 s. Learner taps the shapes (triangle + rectangle) and places the values; app computes | 16 m + 8 m = **24 m** |
| B3n | `numeric` | “What is the acceleration on the same graph?” Learner picks rise and run on the graph; app computes | **2 m s⁻²** |

Intermediate path

| # | Type | Content | Answer |
| --- | --- | --- | --- |
| B1i | `numeric` | v–t falls steadily from +6 to −4 m s⁻¹ over 5 s. “Find the displacement over 5 s.” | Crosses zero at 3 s; +9 m and −4 m → **+5 m**. Distractor 13 m → K-AREA-SIGN feedback |
| B2i | `numeric` | “And the distance travelled?” | **13 m** |

Shared

| # | Type | Content | Answer |
| --- | --- | --- | --- |
| B4 | `spot-error` | s–t straight line from (0 s, 0 m) to (4 s, 12 m). Solution: (1) at 4 s, s = 12 m; (2) so v = 12 m s⁻¹; (3) the rider moves at constant velocity | Line (2): velocity is the slope, **3 m s⁻¹** (K-SLOPE-HEIGHT) |

### Chapter C — Exam it (~4–5 min)

| # | Type | Content | Answer |
| --- | --- | --- | --- |
| C1 | `exam-card` | A train: 0 → 15 m s⁻¹ in 20 s, steady for 30 s, stops in 10 s. (a) **Calculate** the acceleration in the first 20 s. (2) (b) **Calculate** the distance travelled in 60 s. (3) | (a) **0.75 m s⁻²** (b) 150 + 450 + 75 = **675 m** |
| C2 | transfer (`predict` + `order-reasoning`) | A sprinter’s v–t is curved (non-uniform acceleration). “Which method gives the distance in the first 4 s?” then order the explanation | **Estimate the area under the curve** ✓ · s = ut + ½at² (K-SUVAT-ANY) · final v × t (K-POINT-INTERVAL). Chain: a is not constant → SUVAT needs constant a → area under v–t is displacement for any motion → estimate by counting squares |
| C3 | Challenge (`scene-target` + `numeric`) | Car A drives at a steady 12 m s⁻¹; car B starts beside it from rest at 3 m s⁻². “Drag the cursor until B has caught up.” Then: when are they furthest apart? | Equal areas: 12t = 1.5t² → **t = 8 s**, both at **96 m**. Furthest apart when velocities are equal: **t = 4 s**, gap **24 m** |
| C4 | wrap-up | “You can now find acceleration and displacement from any v–t graph.” + Too easy / Just right / Too hard | — |

**Review items:** A1 with new numbers and context · C1(b) variant · B1i reversal variant · B4 variant with a curved s–t (tangent) · C2 method choice with a different curve.

## 15. Definition of done

These checks were written for the original Core format. Apply content, physics and accessibility checks throughout. Use the current owner-review workflow in PRODUCT_CRAFT.md.

**Spec and content**

- [ ] Spec template filled; one idea; spec statements listed
- [ ] Hook targets a named misconception; every distractor has an id and feedback
- [ ] The exam-level problem targets a specific misconception and the learner has the prerequisites to attempt it
- [ ] Options can be told apart without calculating; no step needs mental arithmetic
- [ ] At least three step types per session; exam cards have command words, marks and units
- [ ] One exam card uses a context not seen in the Core session
- [ ] No text, numbers or diagrams copied from Pearson papers

**Build and physics**

- [ ] Every number in the text and every answer comes from `src/physics/`; a test checks each one
- [ ] Scene motion follows the model; arrows attached; nothing is revealed before Check or ahead of a later question
- [ ] At 375×667 the focal point and next action are clear; longer content and large text remain reachable
- [ ] Reduced motion and screen-reader description work; applicable pause and replay controls perform a useful action
- [ ] Text within length limits; contrast ≥ 4.5:1; touch targets ≥ 44 pt
- [ ] Played end to end on a real phone; timing of one motion checked with a stopwatch

**Owner review (Egor)**

- [ ] Physics correct and at exam level
- [ ] At least one “oh, interesting” moment
- [ ] Animations feel smooth and meaningful, not decorative
- [ ] Each session fits in about 10 minutes

## Sources

- [Edexcel IAL Physics specification, Issue 3](https://insworld.edu.sg/wp-content/uploads/2024/02/IAL-Physics.pdf)
- [Worked-example effect and expertise reversal (overview)](https://en.wikipedia.org/wiki/Worked-example_effect)
- [Kalyuga et al. — worked example to problem-solving transition](https://www.skills.sh/garethmanning/claude-education-skills/worked-example-to-problem-solving-transition-designer)
- [Spacing, interleaving, retrieval: one size does not fit all](https://pmc.ncbi.nlm.nih.gov/articles/PMC10950551)
- [Interleaving complex physics (May 2026 digest)](https://carlhendrick.substack.com/p/the-monthly-dispatch-whats-new-in-3c4)
- [Mayer (2020), multimedia principles](https://ugc.futurelearn.com/uploads/files/7d/d6/7dd6188d-c343-4311-b064-ac98d2c95abc/Multimedia_Principles._R._E._Mayer__2020.pdf)
- [PhET simulation design](https://www.aapt.org/Conferences/newfaculty/upload/2018_06_PhET_NFW_presentation.pdf)
- [Beichner (1994), kinematics graphs](https://moodle2.units.it/pluginfile.php/732257/mod_resource/content/1/Testing%20student%20understanding%20kinematics%20graphs.pdf)
