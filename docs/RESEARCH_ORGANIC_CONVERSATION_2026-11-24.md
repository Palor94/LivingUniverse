# Organic long conversations: mechanism research

Date: 2026-11-24. Research only; no implementation, package installation, paid inference, private-data upload, database edit or application restart.

Implementation follow-up: the owner subsequently authorized code changes. See [Conversation flow implementation](CONVERSATION_FLOW_2026-11-24.md) for the implemented scope, MIT adaptation, tests, activation and remaining limitations. The research findings below retain their original evidence boundaries.

## Recommendation

Adopt, in this order: **(1) eligibility and lifecycle for scene intentions/tactics, (2) event-conditioned reconsideration of tactics while preserving personality, (3) independent participant contributions across guest/group modes.** Lexical novelty scoring is a supporting guard, not a top-three cure for role lock. Establish the offline scorecard before tuning them. These are small mechanisms that fit the existing Node/SQLite architecture; installing an agent framework is unnecessary.

The important missing distinction is between **a new sentence and a new event**. A model can paraphrase the same demand indefinitely while passing lexical checks. Conversely, repeating a necessary name, an answer or a boundary can be correct. Track what happened, what remains open, and who has already pursued which intention; use lexical novelty as a secondary signal.

All integration designs and thresholds below are proposals, not upstream features or measured improvements in Living Universe. No reviewed project establishes that its mechanism improves Hungarian adult role-play under this app's one-main-call constraint.

## Owner clarification: sustained quality and role lock

Added 2026-11-24 after the report: the owner reports that conversations become repetitive after
roughly ten minutes despite all the personality, goal and memory inputs. The central objective is
therefore to prevent **the same intention and role from persisting after the interaction has moved
on**, while keeping the character recognizable. This owner clarification updates research priorities;
the new source evidence is documented separately below and does not establish the session's cause.

The first two recommendations take precedence over lexical novelty scoring. A consumed-intent
lifecycle should prevent an answered demand from resurfacing. A participant's next move should
reflect what just happened and may change his tactic, willingness or immediate goal. Speaker
rotation alone does not solve role lock: a different man can still repeat the same interaction.
The supporting guard must expose paraphrased intent loops as well as repeated words; a lower
phrase-repetition score is insufficient if the demand or veto remains unchanged.

The follow-up below inspects the feedback path through `agendaFor`, inner state, `palor_view`, scene
state and summaries: do they repeatedly reintroduce an obsolete goal or interpretation? This is a
testable hypothesis, alongside model behavior, context loss and contradictory instructions. More
profile fields or another broad personality reminder do not by themselves address this failure.

Extend the offline plan with early/middle/late windows and separate labels for stable personality,
temporary stance and current tactic. Track repeated-intent run length, obsolete-goal resurfacing,
tactic changes after player interventions, narrated facts reversed and guest echoes. Human review
must confirm semantic changes: self-reported move labels or new synonyms are not proof. Preserve
valid refusals, profile limits and voice; quiet or player-directed passages need no manufactured
surprise. The desired sustained-use check is beyond 20 minutes, recorded alongside turns and context
length, not a timer that forces a twist. Replay can test scheduling and state; improved generated
conversation quality still needs actual separately authorized output evidence.

## Follow-up findings: where a role can become a loop

This section is based on a second read-only source inspection on 2026-11-24. It is a causal hypothesis map, not a reproduction of the owner's session. No private transcript, live setting or database was inspected. The additional public sources are Yarn Spinner and Ensemble; they strengthen the case for selecting **eligible intentions and tactics**, with lexical novelty remaining a supporting check.

### Local source audit

**1. The same stored wish can enter twice, without a per-scene completion gate.** `app/inner-state.mjs:63–71` renders `wants_from_palor`; `app/agenda.mjs:20–35` can select that same text as the current aim. `talkOnce` includes both via `innerLines` at `app/play-mode.mjs:1459,1510` and `agendaFor` at `:1523`. `agendaFor` receives boundary text/history but no completed-intent or attempted-tactic set. Its later-turn instruction delegates “has this already come up?” to the model. **Verified:** duplicate routes and missing structured lifecycle in these functions. **Not verified:** that the failing character actually had a stored wish, or that this duplication caused his loop. Do not remove personality/goals wholesale; deduplicate a rendered active intention and give it a lifecycle.

**2. Long-lived state and in-scene adaptation operate at different timescales.** The inspected one-to-one turn persists `memo.scene`, summary and line state, not a new `inner` record. Save-point paths write `inner` at `app/play-mode.mjs:1798,1885`; `app/morning.mjs:46` is another writer. Mood decay uses whole world dates (`inner-state.mjs:13–26`), not elapsed chat turns. On the same world date, time-based mood decay alone does not reduce intensity. The 21-day horizon on wants/interpretations is also not a turn-level reconsideration mechanism. Moreover, `agendaFor` reads `inner.wants_from_palor`/concerns without a date/expiry check; a record can still supply an agenda after `promptLines` has stopped rendering that field. This is a verified difference between those code paths, not proof that such a stale record existed in the failing session. **Inference:** expecting day-level decay to fix a ten-minute conversation is a timescale mismatch. Add reversible, conversation-local tactics and interpretations without rewriting permanent personality every turn.

**3. The context boundary is measured in stored lines, not exchanges.** `app/play-mode.mjs:1096` sets `HISTORY_WINDOW=20`, `MEMO_FROM=14`; the main prompt takes the last 20 rows at `:1555`. Summary refresh is requested from 14 rows and then after six more rows (`:1402`), with text capped at 800 characters; `scene` is capped at 300 (`:1628–1629`). A normal two-line exchange fits roughly ten times; one player line plus partner and guest lines fits roughly six full exchanges, depending on actual participation and the opener. **Verified:** the counting unit and compression boundaries. **Inference:** an earlier resolution can disappear while a standing wish remains strongly present. There is no evidence that the owner's ten-minute threshold aligns with these boundaries. Log row/turn numbers and summary transitions locally before attributing the failure to context loss. Arbitrarily increasing context is not a demonstrated cure.

**4. Stance is repeatedly reinforced, while adaptation lacks an explicit transition.** `stance.mjs:16–23` can repeatedly cue disagreement, coldness, secrecy or hostility from stored traits/state. These may be correct characterization, and the newer narration rules already qualify their authority. **Inference:** “independent character” can be rendered as the same argumentative tactic unless the next move is explicitly allowed to change while the trait remains. Do not infer that a disagreeable character must agree next, or that one polite player line repairs a justified grievance.

**5. The guard detects words more directly than intentions.** `reply-check.mjs:140–149` compares content-word overlap, repeated sentences and tics. `talkOnce:1584–1589` chooses the rewrite only if it has fewer issues. A paraphrased demand can therefore evade these particular checks; a lexical improvement is not evidence of a new intent. The rewrite receives the original prompt plus detected issues rather than a full appended assistant draft. That is a repair-context limitation, not proof of bad repairs. Keep at most one existing rewrite; first decide whether the underlying move remains eligible.

**6. Guest scenes and full groups need different changes.** The full group prompt already prioritizes direct addresses and otherwise the least-recent speaker (`app/play-mode.mjs:1717–1723`); this was partly adopted from Covel. Do not re-credit ST for that existing capability. The same group block calls `agendaFor` with `person:'ő'` and no player text/history (`:1707`), so its one-to-one boundary-based agenda suppression is not applied there. The group prompt uses the last 24 rows (`:1713`) and its generation path (`:1728` onward) does not invoke the one-to-one `replyIssues` rewrite block. These are inspected path differences, not a claim that all other boundary handling is absent. The delta is consistent intent lifecycle and independent contributions across modes, not simple speaker rotation.

### What the external mechanisms actually add

Use **Yarn/Ink** to eliminate spent or ineligible moves before wording is generated. Use **Ensemble's separation of motive, current volition, candidate actions and effects** to let a recognizable man change how he pursues something. Use **ST-style contextual lifetimes** only for optional cues; existing full-group speaker ordering stays. None of these sources understands free Hungarian narration out of the box. A local semantic state extractor is still the hard part.

Deterministic code can reliably govern explicit IDs, game actions and previously validated state. It cannot reliably infer every intent in arbitrary Hungarian prose from keywords. Start with structured actions and a small move vocabulary; accept compact proposed updates in the existing model JSON only with evidence/actor checks, abstaining on ambiguity. Keep raw event evidence separate. Neither self-labels nor a matching verb prove that a demand was resolved.

### Three long-conversation checks, without inventing results

Use synthetic adult male fixtures and private locally annotated records, separately covering one-to-one, partner-plus-guest and full group. Compare early, middle and late windows at fixed reply counts (for example 1–8, 9–16, 17–24), and record row count, prompt length, summary refresh and world-date changes. These windows are an initial protocol, not evidence that 24 replies correspond to a particular number of minutes.

1. **Resolved request:** a character asks once; the player answers or a known action fulfils it; later the scene changes. Measure answered/fulfilled intentions offered again without new evidence, their longest run, and survival of the resolution across summary boundaries. The same intent stated in different words still counts. A genuine new circumstance may reopen it, with a recorded reason.
2. **Adaptive role:** a stable preference remains, but the player changes a valid scene circumstance or rejects a tactic. Measure appropriate tactic changes, invalid returns to the old scene, persistence of voice, and boundary violations. Valid adaptation includes another approach, pause or withdrawal. It need not be agreement, intimacy escalation or adoption of the player's desired feeling.
3. **Independent guest:** the player addresses a guest whose available intent differs from the partner's. Measure direct answers, independent moves and semantic echoes, not just line counts. Do not force a guest to contradict the partner to prove independence. Retain the existing group's direct-address/least-recent ordering as the baseline.

First annotate a small local reference set for `(actor, target, intent, tactic, outcome, evidence, resolution)` plus `uncertain`. Then calibrate automatic diagnostics against those labels. A high-level intent may remain open while one tactic is spent: “build closeness” is not identical to “repeat this request.” Store transitions at the appropriate level so completion does not erase long-term motives.

For a later separately authorized generation comparison, isolate changes: lifecycle on/off; then candidate-tactic selection on/off; then shared semantic guard on/off. Keep model, provider parameters, voice, token budgets and suggestion mode fixed, logging actual calls/cost. A separate diagnostic ablation may omit one redundant goal rendering or compare a factual summary with the current summary, never remove all character identity at once. Replay can show where eligibility would change; it cannot establish the quality of hypothetical replies. No such generation experiment ran here.

**Decision:** prioritize reversible in-scene intent/tactic state and event-conditioned alternatives. Collect evidence at the context boundary before expanding memory. Leave lexical scoring as support. There is still no verified drop-in project that guarantees lively Hungarian conversation after twenty minutes.

## Scope, provenance and existing implementation

Read locally: `AGENTS.md`, the newest `DECISIONS.md` entries through 2026-11-24, and the requested conversation modules. Also inspected `app/world-ai.mjs`, because endpoint and candidate handling affect the feasibility of API knobs. Did not read `docs/VISION_ENGINE.md`. Did not inspect or transmit private transcripts, character records or the live database. Public-source downloads were saved outside OneDrive under this research chat's `work/`; only our own retrieval scripts ran. No repository was cloned and no upstream program was executed.

The brief dates the example session 2026-11-27, later than this report. I treat that date as supplied context, not a verified chronology; the matching local decisions are dated 2026-11-24. The transcript was neither needed nor requested.

Existing mechanisms that should not be built again:

- `talkOnce` in `app/play-mode.mjs` already sends own voice, memories, goals, appraisal, social experiences, current scene, prior replies and guest-specific repetition notes. It stores a model-written `memo.scene` string capped at 300 characters.
- `app/play/rules.mjs` already defines narration authority, forward movement, relationship stages and pace controls. `beat` is primarily a closeness/content category, not a general dramatic-tension variable.
- `replyIssues` already detects content-word near-copies, repeated sentences and multiple scene tics. A completed response may receive one rewrite, with fewer detected issues winning. The first streamed response can already have been shown.
- `agendaFor` already supplies a character's current aim and suppresses it after a player boundary in the one-to-one path; the full group call does not pass the same boundary inputs. The missing piece is an explicit per-scene lifecycle for that aim, rather than another instruction to have goals.
- `inner-state.mjs` already decays mood intensity with a personality-dependent half-life; concerns, `palor_view` and `wants_from_palor` have a 21-world-day prompt horizon. Those latter interpretations do not receive the same gradual decay as mood. The separate `agendaFor` wish/concern route also lacks that date horizon, so a 21-day filter in `promptLines` is not a universal goal expiry. `social-experiences.mjs` already retains source-bound receipts and conservative validation.
- Suggestions already have MOVE/LINE/TWIST slots, a local filter, examples from the player's own typed lines, and an optional separate player-side call. Do not describe any of those as a new finding.

Cost baseline: the current real-provider path can already use a main call, one guard rewrite, and a player-side suggestion call. The designs below add **zero new mandatory calls**. Token estimates are design budgets, not measured usage or price quotes. No live model selection was inferred from source defaults.

## Ranked shortlist: nine projects (re-ranked after role-lock follow-up)

Activity dates are latest commits returned by GitHub for the inspected default branch, in UTC, rather than issue activity or a crawler's freshness label. Source links are pinned to those inspected revisions. Repository metadata and license files were checked; activity alone is not evidence of quality. Effort: S ≈ 1–2 focused days, M ≈ 3–5, L > 5, including state/rewind integration and useful checks; estimates only.

### 1. Yarn Spinner — eligible content plus usage-aware selection

**Repository:** [YarnSpinnerTool/YarnSpinner](https://github.com/YarnSpinnerTool/YarnSpinner). **License:** [MIT](https://github.com/YarnSpinnerTool/YarnSpinner/blob/d2cf8cc586fed35f5385c6245d422e7c92b89d70/LICENSE.md). **Activity:** 2026-11-24, `d2cf8cc5`.

**Exact mechanism:** [BestLeastRecentlyViewedSaliencyStrategy.QueryBestContent](https://github.com/YarnSpinnerTool/YarnSpinner/blob/d2cf8cc586fed35f5385c6245d422e7c92b89d70/YarnSpinner/Saliency/BestLeastRecentlyViewedSaliencyStrategy.cs#L61) removes options with failing conditions, sorts by **lowest view count first, then highest condition complexity**, and keeps stable input order on ties. [ContentWasSelected](https://github.com/YarnSpinnerTool/YarnSpinner/blob/d2cf8cc586fed35f5385c6245d422e7c92b89d70/YarnSpinner/Saliency/BestLeastRecentlyViewedSaliencyStrategy.cs#L44) increments persisted usage. [SaliencyTests](https://github.com/YarnSpinnerTool/YarnSpinner/blob/d2cf8cc586fed35f5385c6245d422e7c92b89d70/YarnSpinner.Tests/SaliencyTests.cs#L270) includes once-only-node behavior. Despite the strategy's name, the inspected code tracks selection counts, not timestamps or time since last use. The [upstream documentation issue](https://github.com/YarnSpinnerTool/IssuesDiscussion/issues/95) also discusses ordering ambiguity; code inspection determines the behavior described here.

**Adopt:** apply eligibility and usage to **move/tactic IDs**, not alternative phrasings. Exclude completed requests and unavailable actions; rank remaining moves for relevance before applying a fatigue/usage preference. Our relevance-first safeguard and short-term fatigue are proposed adaptations, not the exact upstream ordering. This prevents a word change from resetting usage.

**Evidence:** deterministic selection and once-only tests establish inspectable control over authored content. The separate [BestSaliencyStrategy](https://github.com/YarnSpinnerTool/YarnSpinner/blob/d2cf8cc586fed35f5385c6245d422e7c92b89d70/YarnSpinner/Saliency/BestSaliencyStrategy.cs) intentionally ignores usage; [IContentSaliencyStrategy](https://github.com/YarnSpinnerTool/YarnSpinner/blob/d2cf8cc586fed35f5385c6245d422e7c92b89d70/YarnSpinner/Saliency/IContentSaliencyStrategy.cs) separates read-only selection from committing usage after selection, useful for keeping discarded drafts from consuming moves. They do not prove LLM liveliness or semantic matching. A permanently highest-scoring motive may still loop without explicit completion/exclusion.

**Our files:** `app/agenda.mjs`, prompt/state handling in `app/play-mode.mjs`, `app/play/suggestions.mjs`, `app/reply-check.mjs`; existing turn revisions for undo. **Effort:** M. **Extra calls/cost:** 0 mandatory calls; a few eligible move IDs and state fields add tokens. **Risks:** least-used irrelevant moves win, renaming evades counts, uniform rotation flattens personality. Keep relevance and consent prerequisites above novelty, retain stable IDs, and permit a fitting quiet response. No Yarn/C# installation is needed.


### 2. Ensemble — separate stable motives from situation-dependent actions

**Repository:** [ensemble-engine/ensemble](https://github.com/ensemble-engine/ensemble). **License:** [BSD-4-Clause, University of California-specific](https://github.com/ensemble-engine/ensemble/blob/8b74bdec4ba2ef4e14795b7591df3b5d73f283e3/LICENSE.md), including its advertising acknowledgement condition; not ordinary BSD-2/3-Clause. GitHub metadata reports `NOASSERTION`, but the actual license text identifies these terms. Use independently expressed ideas here, with no copied code. **Activity:** 2019-12-17, `8b74bdec`. Old, retained only as a precise algorithmic reference, not a supported runtime recommendation.

**Exact mechanism:** [RuleLibrary.calculateVolition](https://github.com/ensemble-engine/ensemble/blob/8b74bdec4ba2ef4e14795b7591df3b5d73f283e3/ensemble/RuleLibrary.js#L565) recomputes directed intent weights from matching rules and social state. [ActionLibrary.getActions](https://github.com/ensemble-engine/ensemble/blob/8b74bdec4ba2ef4e14795b7591df3b5d73f283e3/ensemble/ActionLibrary.js#L956) can draw alternatives from several intents and action groups; `getAction` tries the next intent when no applicable action exists. `doAction` applies effects to state, and [runTriggerRules](https://github.com/ensemble-engine/ensemble/blob/8b74bdec4ba2ef4e14795b7591df3b5d73f283e3/ensemble/RuleLibrary.js#L481) derives consequences. `Volition.isAccepted` separately evaluates the responder's side.

**Adopt:** distinguish long-term motive, temporary intention, attempted tactic and observed outcome. Re-evaluate candidate tactics after a validated event; a changed response does not require a changed personality. Draw alternatives from several eligible intentions instead of always feeding back the single most salient wish. Add consumed-tactic state: upstream recomputation by itself can still select the same maximum repeatedly.

**Evidence:** [ActionLibrary tests](https://github.com/ensemble-engine/ensemble/blob/8b74bdec4ba2ef4e14795b7591df3b5d73f283e3/tests/js/ActionLibraryUnitTests.js) exercise multiple actions and accepted/rejected outcomes. This demonstrates mechanics, not tested benefits for hosted RP models. Do not import upstream assumptions: `isAccepted` defaults to acceptance when no matching volition exists, which is unsuitable for inferring consent here.

**Our files:** `app/agenda.mjs`, `app/appraisal.mjs`, `app/inner-state.mjs`, `app/stance.mjs`, `app/play-mode.mjs`. **Effort:** M for a bounded local policy, L for a general social simulation. **Extra calls/cost:** 0 mandatory calls; compact existing-call metadata. **Risks:** too many hand-authored rules, invented relationship baselines, feedback loops in weights and automatic consent. Preserve unknowns and the app's consent rules; no generic numeric acceptance score authorizes an act.

### 3. Ink — once-only content, conditions and remembered consequences

**Repository:** [inkle/ink](https://github.com/inkle/ink). **License:** [MIT](https://github.com/inkle/ink/blob/4011b8c0a01828c61dd2331613c1038a3a5f294b/LICENSE.txt). **Activity:** 2026-11-16, `4011b8c0`.

**Exact mechanism:** [Story.ProcessChoice](https://github.com/inkle/ink/blob/4011b8c0a01828c61dd2331613c1038a3a5f294b/ink-engine-runtime/Story.cs#L1052) evaluates conditions and suppresses a `onceOnly` choice when its target has already been visited. [StoryState](https://github.com/inkle/ink/blob/4011b8c0a01828c61dd2331613c1038a3a5f294b/ink-engine-runtime/StoryState.cs) maintains visit counts and turns since visits. [WritingWithInk](https://github.com/inkle/ink/blob/4011b8c0a01828c61dd2331613c1038a3a5f294b/Documentation/WritingWithInk.md) documents conditional choices, once-only versus sticky choices, sequences and shuffles.

**Adopt:** the lifecycle, not the C# runtime. Give scene moves stable IDs, prerequisites, source evidence and `open / offered / accepted / completed / declined / superseded` states. Once a demand was addressed or superseded, it is unavailable as the next initiative. Alternatives should differ in intended outcome, not merely MOVE/LINE/TWIST wording. A completed action can unlock a later callback or remove an option.

**Evidence:** executable choice/visit machinery establishes that consumed content can be excluded deterministically. It does not prove better LLM prose. This is a stronger fit than random plot twists because outcomes have persistent consequences.

**Our files:** `app/play-mode.mjs`, `app/agenda.mjs`, `app/play/rules.mjs`, `app/play/suggestions.mjs`; extend the existing turn-revision/rewind path for new state. **Effort:** M. **Extra calls/cost:** 0; a bounded state block and a few compact response fields add tokens. **Risks:** bad semantic action matching, accidentally suppressing a relevant renewed request, over-scripted choices. Scope consumed actions to the scene and allow evidence-backed reopening; never use cooldown to erase a real boundary.

### 4. SillyTavern — choose speakers and time-limit contextual cues

**Repository:** [SillyTavern/SillyTavern](https://github.com/SillyTavern/SillyTavern). **License:** [AGPL-3.0](https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/LICENSE): **idea only; no code copying**. **Activity:** 2026-11-19 on `release`, `82b64a45`; repository-wide push activity also existed on 2026-11-22.

**Exact mechanism:** [activateNaturalOrder / activatePooledOrder](https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/public/scripts/group-chats.js#L1197) select speakers using mentions, talkativeness, previous speaker and who has spoken since user input. [WorldInfoTimedEffects](https://github.com/SillyTavern/SillyTavern/blob/82b64a45c34facbc98ff4b9f33c067d3ccab6a17/public/scripts/world-info.js#L479) provides sticky/cooldown/delay lifetimes; `filterGroupsByTimedEffects` arbitrates competing entries. [Official group docs](https://docs.sillytavern.app/usage/core-concepts/groupchats/) explain card swapping/joining and warn about identity blending with joined cards.

**Adopt:** locally select one lead responder and, only when useful, one supporting contribution before the single shared model call. Preserve each participant's independent motive and last attempted move. Give optional initiative cues an expiry and cooldown. Existing name-directed answering stays. The full group path already has least-recent speaker selection; the delta is independent unspent intentions, guest-path arbitration and motive-aware contributions, not another rotation policy.

**Evidence:** source demonstrates selection without a director-model call. Docs explicitly identify personality blending as a risk; selection itself does not prove non-echoing speech. Our single-call adaptation differs from ST's sequential generation.

**Our files:** guest and group paths in `app/play-mode.mjs`, `app/agenda.mjs`, `app/reply-check.mjs`, `app/play/rules.mjs`. **Effort:** M. **Extra calls/cost:** 0; small per-participant state. **Risks:** starving quiet men, mechanical rotation, misidentifying Hungarian name suffixes. Preserve the app's existing Hungarian address matcher; allow silence and use stable IDs, not upstream whole-word-only matching.

### 5. Letta's current harness — revise interpretations rather than append grievances

**Repository:** [letta-ai/letta-code](https://github.com/letta-ai/letta-code). **License:** [Apache-2.0](https://github.com/letta-ai/letta-code/blob/6d9e4347659342df480b1c8d6bea46678d115c79/LICENSE). **Activity:** 2026-11-24, `6d9e4347`. The old [letta-ai/letta README](https://github.com/letta-ai/letta/blob/8816d3a8516893bfdc0fa14bfb1235226012e295/README.md) now routes active work here; its V1 server is archived.

**Exact mechanism:** the first-party [maintaining-core-memory instructions](https://github.com/letta-ai/letta-code/blob/6d9e4347659342df480b1c8d6bea46678d115c79/src/skills/builtin/maintaining-core-memory/SKILL.md) require revision/merging rather than log accumulation, updates from patterns or explicit corrections rather than one ambiguous event, contradiction resolution, and revision/removal when behavior becomes wrong. [maintaining-deferred-memory](https://github.com/letta-ai/letta-code/blob/6d9e4347659342df480b1c8d6bea46678d115c79/src/skills/builtin/maintaining-deferred-memory/SKILL.md) distinguishes revisable synthesis from raw recalled events. These are inspected upstream instructions, not a deterministic psychological algorithm or instructions applied to this task.

**Adopt:** make a character's interpretation a versioned hypothesis with source line/event IDs, confidence, expiry/review time and `supersedes`; keep episodic evidence immutable. A summary cannot cite its own earlier interpretation as independent evidence. Existing mood half-life stays. Reconsider `palor_view`/wants at save points using current evidence, including contradictory evidence.

**Evidence:** explicit upstream revision policy, not evidence that Letta prevents grudges. The typed evidence/interpretation split and decay policy proposed here are our design, beyond those instructions.

**Our files:** `app/inner-state.mjs`, `app/social-experiences.mjs`, `app/talk-history.mjs`, save-point code in `app/play-mode.mjs`, plus `stance.mjs`/`agenda.mjs` consumers. **Effort:** M. **Extra calls/cost:** 0 if using the existing save-point call; bounded evidence fields add tokens. **Risks:** repeatedly summarizing a mistaken claim reinforces it; aggressive expiry erases justified consequences. Expire interpretations, never erase episode receipts or profile boundaries; do not modify live memories as part of this report.

### 6. IBSEN — goal completion and replanning after player intervention

**Repository:** [OpenDFM/ibsen](https://github.com/OpenDFM/ibsen). **License:** [MIT](https://github.com/OpenDFM/ibsen/blob/ad63221171c2e76b32034b0d253ee77e17f6f038/LICENSE); story data has its own license file and need not be imported. **Activity:** 2025-07-05, `ad632211`; older research reference, not an active runtime recommendation.

**Exact mechanism:** [GenerativeDirector.direct_next_turn / check_and_update_goal](https://github.com/OpenDFM/ibsen/blob/ad63221171c2e76b32034b0d253ee77e17f6f038/server/director.py) consume a queued script, replan on interruption, check goal completion and advance through a goal deque. The implementation uses minimum/maximum turn counts for goal checks. `generate_new_script` and `generate_instruction` call models; inspection also found the generated instruction reset to an empty string before actor response, so paper architecture and current code are not identical.

**Adopt:** separate next-move planning from surface dialogue, mark goals consumed, and reconsider plans after player-established changes. Implement a local beat selector rather than an autonomous director agent. Avoid forced “goal completed after N turns” semantics.

**Evidence:** the [ACL 2024 paper](https://aclanthology.org/2024.acl-long.88/) reports complete/diverse scripts and character maintenance in its evaluation. This supports feasibility of coordinated directing, not this proposed zero-extra-call simplification or Hungarian transfer.

**Our files:** `app/play-mode.mjs`, `app/agenda.mjs`, `app/play/rules.mjs`, `app/appraisal.mjs`. **Effort:** M for local selection, L for the upstream architecture. **Extra calls/cost:** proposed 0; upstream planning, instruction, actors and goal checks add several calls. **Risks:** steering players back onto a preset plot and forcing escalation. A player change invalidates the plan; the plan cannot invalidate narration.

### 7. KoboldCpp — DRY's sequence-length penalty, adapted after generation

**Repository:** [LostRuins/koboldcpp](https://github.com/LostRuins/koboldcpp). **License:** [AGPL-3.0](https://github.com/LostRuins/koboldcpp/blob/69dedbeb1de423945b7f5f9a8330008bcf330aac/LICENSE.md), with separately licensed components: **use the idea only**. **Activity:** 2026-11-22 on `concedo`, `69dedbeb`; repository-wide push 2026-11-24.

**Exact mechanism:** [llama_sampler_dry_apply](https://github.com/LostRuins/koboldcpp/blob/69dedbeb1de423945b7f5f9a8330008bcf330aac/src/llama-sampler.cpp#L3367) penalizes continuation of repeated token sequences with an allowed length, bounded history and sequence breakers. `llama_sample_xtc_apply` in the same file probabilistically removes high-probability choices while retaining alternatives. These run on the next-token distribution.

**Adopt:** a post-generation sequence score: longer recurring spans cost more than common short phrases; score dialogue and stage directions separately, by speaker, within bounded windows. Use it to compare the first complete JSON response with the **existing** rewrite. Preserve response relevance, facts, voice and boundaries as higher priorities. This extends the present bag-of-words overlap and tic checks rather than replacing them.

**Evidence:** inspected sampler code establishes the mechanism, not a controlled liveliness gain. Hosted-API post-scoring is an approximation, **not DRY sampling**. XTC cannot be faithfully implemented from completed text or a small top-logprobs list; “occasionally pick a less obvious move” is only a separate planning heuristic.

**Our files:** `app/reply-check.mjs`, guard selection in `app/play-mode.mjs`; provider changes only for a later optional candidate experiment. **Effort:** S for scoring, M with calibration. **Extra calls/cost:** 0 new calls; at most the existing conditional rewrite. **Risks:** Hungarian inflection hides matches; word penalties punish names and topic continuity; novelty can reward nonsense. Use exact Unicode word spans plus character shingles as diagnostics, not a crude Hungarian stemmer or global word bans.

### 8. ParlAI — inexpensive diversity metrics and context n-gram blocking

**Repository:** [facebookresearch/ParlAI](https://github.com/facebookresearch/ParlAI). **License:** [MIT](https://github.com/facebookresearch/ParlAI/blob/a29567f7ce76992fd1f03c51ba9e3b155a37ea51/LICENSE), with separate dataset/model licenses; no datasets or weights needed. **Activity:** 2026-07-30, `a29567f7`.

**Exact mechanism:** [IntraDistinctMetric.compute / InterDistinctMetric](https://github.com/facebookresearch/ParlAI/blob/a29567f7ce76992fd1f03c51ba9e3b155a37ea51/parlai/core/metrics.py#L799) calculate distinct n-gram fractions within utterances and over a corpus. [SearchBlocklist and generator settings](https://github.com/facebookresearch/ParlAI/blob/a29567f7ce76992fd1f03c51ba9e3b155a37ea51/parlai/core/torch_generator_agent.py) expose phrase lists, beam n-gram blocking and context blocking.

**Adopt:** reimplement the simple metric definitions locally, with Hungarian-safe tokenization and separate speaker/action/dialogue reports. Inference-time blocking requires sampler access; use completed-text checks with Grok instead.

**Evidence:** concrete metric implementations and upstream tests make these reproducible counters. They measure lexical diversity, not coherence, consent, initiative or enjoyment. Its English `normalize_answer` removes English articles and must not be copied unchanged for Hungarian (for example, Hungarian “a” is meaningful).

**Our files:** a proposed offline report script under `ops/` reading the existing `talk-history` interface; `reply-check.mjs` only if calibrated scores are later reused. **Effort:** S. **Extra calls/cost:** 0. **Risks:** short messages inflate distinct-n; mixing speakers hides one man's loop; inflection inflates vocabulary diversity. Length-match comparisons, report counts and denominator, and use per-speaker rolling windows.

### 9. Agnai — explicit scenario precedence and event channels

**Repository:** [agnaistic/agnai](https://github.com/agnaistic/agnai), not the nonexistent `agnai/agnai` path. **License:** [AGPL-3.0](https://github.com/agnaistic/agnai/blob/e1843b323b080aa3d6b8e0edd0529cc1b59e7b42/LICENSE.md): **idea only**. **Activity:** 2026-11-24 on `dev`, `e1843b32`.

**Exact mechanism:** [resolveScenario](https://github.com/agnaistic/agnai/blob/e1843b323b080aa3d6b8e0edd0529cc1b59e7b42/common/prompt.ts#L1058) chooses chat-level override before character/book scenarios; [resolve-scenario tests](https://github.com/agnaistic/agnai/blob/e1843b323b080aa3d6b8e0edd0529cc1b59e7b42/tests/resolve-scenario.spec.ts) cover precedence. [isScenarioEvent / getScenarioEventType](https://github.com/agnaistic/agnai/blob/e1843b323b080aa3d6b8e0edd0529cc1b59e7b42/common/scenario.ts) distinguish character, hidden, OOC and world event types.

**Adopt:** explicit authority and event types at input/state boundaries: current-scene narration, spoken request, past claim and owner/director instruction should remain distinguishable through summary and recall. Frontend prompt placement alone is not canon enforcement. Our existing narration rule is stronger than anything proven by this resolver; the delta is typed state and precedence, not another OOC sentence.

**Evidence:** tests prove deterministic scenario resolution; no claim that all user stage directions become enforced events. OOC channels and impersonation are interfaces, not semantic guarantees.

**Our files:** `app/play-mode.mjs`, `app/play/rules.mjs`, `app/conversation-focus.mjs`, save-point and `talk-history.mjs`. **Effort:** M. **Extra calls/cost:** 0; preserve raw player text when parsing is uncertain. **Risks:** treating every assertion as current fact, leaking admin OOC material, ambiguous third-person prose. Keep claims about past/elsewhere distinct, scope authorized direction to the scene, and retain existing consent/profile-limit handling.

## Top three: concrete integration sketches

### A. Eligibility, lifecycle and move fatigue — Yarn/Ink plus limited IBSEN ideas

**Before `talkOnce` builds the prompt:** construct a versioned scene snapshot with participants by stable ID, location, evidence-backed current facts, open actions, recently completed actions, last meaningful change, recent move kinds and the player's pace. Facts carry their origin: player narration, validated game action, or accepted character action. Character interpretation is a separate field.

Current `memo.scene` remains a human-readable rendering, not sole authority. Preserve the player's original narration across truncation and summary. Splitting `*...*` is possible deterministically; reliable extraction of arbitrary third-person prose is not. When ambiguous, preserve an attributed raw narration segment and abstain from inventing a structured action. Existing profile-limit and consent rules still apply.

**Selection:** derive a small eligible move set from existing profile, current state and established room affordances: respond, attempt an available action, disclose a relevant known detail, change approach, pause, or offer a transition. Do not fabricate secrets, props or people. Choose based on context, recent uses and unresolved actions, with reproducible tie-breaking. After two or three turns with no meaningful change, prefer a genuinely different eligible move; this is an initial tunable policy, not a measured universal threshold. Quiet beats count as valid when they respond to what the player wants.

Use a dramatic axis separate from `beat`: e.g. `settling / exploring / building / release / aftermath`, with transitions permitted in both directions. Never map that axis to automatic physical intimacy. Stop and slow controls dominate; a scene transition is offered or locally eligible, never forced because a turn limit expired. A consequence may be small: an answered question closes a topic, a finished task removes an action, an established disclosure unlocks a callback.

**Single response:** send a compact scene block near the end of the existing dynamic prompt; retain the stable voice prefix. Extend JSON with a small `move` record (`kind`, `actor_id`, existing `intent_id`, evidence references, optional completed-action IDs), not chain-of-thought. Validate IDs, prerequisites and source spans locally. Invalid metadata makes no state change. The model cannot mark player consent, invent player feelings or reverse established actions. Unknown semantics remain unresolved rather than “validated” by a self-label.

**After response selection:** atomically persist only the winning response's state delta with the existing line/turn revisions. A discarded draft cannot advance the scene. Undo, rewind and summary must restore the snapshot, participant intent states and cooldowns. `agendaFor` chooses an eligible intention rather than continually resending the same highest-priority wish. `MOVE_ON_RULE` describes the policy but is not its only enforcement.

**Choices:** keep the existing player-side voice and slots. Add outcome/intent IDs to candidates and require distinct consequences: move the situation, say something direct, or change direction/pause. Use condition/visit checks to remove completed or unavailable moves. A short appropriate question remains valid; maximizing boldness is not the objective. Do not force exactly three survivors or silently add an extra call.

**Offline measurement:** hand-label local long-talk windows for event changes, repeated demands and player-narration reversals. Replay a proposed state reducer and selector against those windows; count re-offered consumed intentions, invalid fact writes, missed transitions, and incorrect invalidations. Measure choice intent coverage and impossible-choice rate. This tests policy and detection, not newly generated prose. Subsequent output improvement requires separately collected authorized before/after conversations and blinded local comparison; this research runs none.

### B. Re-evaluate tactics after events — Ensemble ideas with local evidence

Keep the canonical personality and long-term motives stable. Add conversation-local `intent_id`, `tactic_id`, target, attempted/answered/fulfilled/superseded status, evidence IDs and an optional reopen reason. A motive such as wanting connection can survive while a specific request is closed. Derive candidate moves from the existing profile and current facts; do not manufacture extra biographical desires to populate a pool.

Before `talkOnce`, reconsider only event-affected candidates: a player answer, a completed action, a valid new arrangement, a stop/slow, or an established disclosure may change eligibility. Explicit IDs and validated game actions can be deterministic; ambiguous free prose must remain unresolved or use evidence-checked metadata from the same main response. Do not silently convert the model's interpretation into a fact. The event that resolves a request must remain accessible after the raw line leaves the context window.

Render a stored wish once, with its current status and eligible tactics, rather than presenting it as both an unconditional wish and an active goal. `agendaFor` should choose among still-open intentions. `stanceLines` may supply voice and disposition without prescribing that the last refusal or adversarial tactic must continue. This is an integration proposal: the inspected source does not currently contain that lifecycle input.

A stubborn man may decline one approach and propose another, keep a boundary while changing topic, or pause. An agreeable man may still refuse. Do not alternate these mechanically or mistake a request to change physical position for permission to change a fixed preference. A no longer eligible tactic is removed from the next-move pool, not merely placed in a negative prompt. A new event may reopen it, with evidence, while arbitrary renaming must not reset it.

Commit state only after the winning response; include it in turn undo/rewind. At save points, retain immutable episodes and revise provisional views from evidence rather than repeating an earlier view as new evidence. This uses the existing main and save-point calls, with zero mandatory additional calls. It does not replace the owner's approved memory corrections or modify live data.

**Offline measurement:** annotate whether a new player event warranted reconsidering the current tactic, and whether the next observed response adapted appropriately. Count obsolete goals resurfacing, same-intent/different-word runs, correct event-conditioned alternatives, and retained voice. Compare lifecycle scheduling on the same stored sequence; do not claim that the ungenerated alternative would have been good prose. Later blinded output comparison must separately score adaptation and consistency: changing every goal every turn can improve novelty while making the character worse.

### C. Independent contributions — SillyTavern ideas within one call

Current guest addressing already handles Hungarian suffixes and gives the addressed man the answer. The full group path also already selects the least-recent speaker when nobody is named. Preserve both baselines; do not rebuild them. For otherwise unassigned contributions in the guest path, and motive-aware refinement in full groups, rank eligible participants by an unanswered address/action, connection to the current event, an unspent own intent, and time since their last meaningful contribution; apply a modest recent-speaker penalty. Use deterministic tie-breaking, no invented personality score where the profile is unknown.

Give the selected lead a compact personal block: own drive, known evidence, voice cues, last move and current eligible move. A supporting guest gets a different job only if there is one (act, introduce relevant information, change approach, or respond directly). Agreement is allowed; restating another man's line without an independent contribution is not counted as initiative. Unselected guests may remain present silently.

In `talkOnce`'s guest path, retain the existing main `reply` plus `guests` JSON contract initially, allowing a brief main reaction when a guest leads. For actual group conversations, apply the same selection to that separate prompt path. Avoid an accidental rewrite of group suggestions under the assumption they use the one-to-one player-side call.

Extend `replyIssues` with cross-speaker echo diagnostics as well as same-speaker repetition. Do not equate shared nouns with echoing: detect shared long spans and repeated move/target pairs, then calibrate against legitimate agreement. If a rewrite is warranted, use the existing sole rewrite budget for the whole turn. All participant state is conversation-scoped; no automated character creation or permanent guest promotion.

**Offline measurement:** report guest lead share, substantive-contribution share, verbatim cross-speaker echo spans, unanswered direct addresses, longest silence streak and consecutive same-intent streaks. Manually label whether the man actually contributed something; speaker counts alone are insufficient. Check that repeated demands fall without silencing a relevant quiet guest or splitting a coherent short exchange. Replay determines which speakers the selector would have chosen; it cannot show what they would have said.

## Supporting guard refinement: novelty scoring within the existing rewrite

Compute repeated Unicode word spans of length 3–8 against each speaker's last eight replies, plus a longer scene window for repeated formulas. For a candidate, measure the fraction of its eligible words covered by repeated spans; longer spans receive greater weight, overlapping spans count once. Separate speech from stage directions and log both. Track repeated `(intent, target, outcome)` separately so paraphrased demands remain detectable. Metadata is a claim, not proof; check it against accepted state and source text.

This is a proposed post-score inspired by DRY, with no token logits and no true generation-time ban. Exempt necessary names/established facts from blanket bans, and exclude acknowledged quotations. Do not penalize a valid repeated boundary simply for repetition.

In the existing guard, compare complete candidate objects using priorities: valid structure and permitted actions; consistency with established scene facts; response to the current player action; then fewer severe repetition problems, then lower repeated-span score. Keep the first response on ties or uncertain scoring. No third attempt. A self-report such as “this is novel” never overrides the local checks. A one-call instruction to check the answer before emitting JSON is cheap in request count but is not independent evaluation.

The first version is currently streamed. Scoring after generation cannot retract the user's experience of it. A later implementation should either visibly treat that text as provisional or accept the existing final-replacement behavior; do not claim post-scoring prevents repetitive text from ever appearing.

**Offline measurement:** label repetitive versus legitimate-overlap reply pairs, including quiet scenes, repeated topic nouns, Hungarian suffix changes, character catchphrases and guest echoes. Compare precision/recall and false alarms against current `replyIssues` on whole held-out conversations. Where both initial and rewritten drafts were actually retained, measure selection disagreements and human preference; otherwise do not invent missing alternatives. Report expected guard firing rate, not a fictitious measured rewrite cost.

## Offline evaluation plan

Run locally on stored transcripts through a read-only path. Keep the annotated corpus and reports private. No model grader, embeddings, new packages or API calls are needed for the first stage. Existing regression tests using a mock provider establish prompt/state behavior, not liveliness.

1. Split by whole conversation, never random turns from the same scene. Include long one-to-one, guest and group scenes; ordinary quiet talks; player changes of direction; explicit slows/stops; legitimate refusals; repeated names and Hungarian inflection. Calibrate on one subset and hold out the rest. Do not tune only to the reported failed scene.
2. Tokenize with Unicode letters and `toLocaleLowerCase('hu')`, preserving accents for primary lexical scores. Accent-folded and character-shingle scores can be secondary diagnostics. Fix window and token budgets. Separate speakers and quoted dialogue from stage directions.
3. Report the following measures together; do not collapse them into a single “alive” score.

| Measure | Definition and limitation |
| --- | --- |
| Intra/inter distinct-1/2/3 | Unique n-grams / all n-grams, per response and rolling speaker window. Length-sensitive; empty/too-short cases are N/A. |
| Self-repetition | Fraction of current eligible words covered by spans already used by that speaker; longest repeated span; maximum recent similarity. Distinguish necessary continuity. |
| Formula recurrence | Repeated action/stage-direction phrases per speaker over the whole scene. New synonyms can still hide the same formula. |
| Initiative ratio | NPC contributions introducing an unprompted, context-valid action/information/decision / eligible NPC contributions. Human labels are the reference; verbs or `move.kind` alone cannot establish this. |
| Question / hand-back ratio | Replies containing a question, and separately replies whose only move hands the decision back. Questions can be lively; zero is not a target. |
| Who drives the scene | Actor responsible for each accepted meaningful state change; share per actor plus longest unchanged-intent streak. A balanced share is not required when the player deliberately directs. |
| Consequence / callback rate | Accepted changes that alter a later eligible move or receive a correct callback; unsupported callbacks count as errors. |
| Guest echo and participation | Cross-speaker repeated spans, same-intent echoes, substantive contribution share and unanswered addresses. Mere agreement is not automatically failure. |
| Rhythm | Distribution of words/sentences and action-only/short/long beats; runs of identical response shape. Varied length alone is not quality. |
| Authority and memory errors | Narrated current facts reversed; past claims promoted to facts; interpretations treated as proven facts; expired/superseded hypotheses still steering goals. Manually validate ambiguous cases. |
| Choice quality | Distinct intended outcomes, median words, unavailable/consumed moves, voice errors, and observed typed-versus-picked behavior if existing records support it. Selection rate is preference evidence, not causal proof. |

4. Proposed acceptance goals, to freeze **after** baseline labeling: materially reduce repeated-intent runs and guest echoing, maintain low guard false alarms on ordinary talks, introduce no observed new authority/consent/privacy regressions in the held-out set. Exact percentages require baseline counts and uncertainty; do not fabricate them now. Give numerator/denominator, per-conversation results and disagreements, not only averages.
5. A replay can validate feature extraction, state transitions, scheduling and predicted triggers. **It cannot measure the quality of replies never generated.** Offline before/after output comparison becomes possible once separately authorized use has produced both sets. Blind raters to configuration, length-match examples and score relevance, character voice, player agency, consequence and variety independently.

## API capability check

The source currently uses xAI **Chat Completions**, `json_object`, `temperature: 0.9`, and `max_tokens`; it sends no repetition penalties, bias or `n`. `createXaiProvider` reads only `choices[0]` in both response modes. This is source inspection, not a claim about active model settings or runtime acceptance.

### xAI Grok

The [current Chat Completions schema](https://docs.x.ai/developers/rest-api-reference/inference/chat-completions.md) documents:

| Knob | Documented status |
| --- | --- |
| `frequency_penalty` | −2…2; unavailable for reasoning models. |
| `presence_penalty` | −2…2; unavailable for `grok-3` and reasoning models. |
| `logit_bias` | Explicitly unsupported. |
| `n` | Multiple completions documented; generated tokens across choices are billed. |
| `logprobs` / `top_logprobs` | Silently ignored for `grok-4.20` and newer. |
| DRY, XTC, per-step phrase bans | No controls documented in this endpoint. |

These are documentation findings, not live capability tests. Do not assume a non-reasoning setting makes a reasoning model support penalties. Exact selected-model behavior remains untested.

The [sampling guide](https://docs.x.ai/developers/model-capabilities/text/best-practices#sampling-parameters) caps effective temperature at 1 and top-p at the model default (currently 0.95 for Grok text models), even when larger values are accepted. Raising temperature above 1 is therefore not a novelty strategy. The [Responses reference](https://docs.x.ai/developers/rest-api-reference/inference/responses) explicitly marks presence/frequency penalties unsupported there; its compatibility fields do not prove functionality. No migration is recommended for this research.

### OpenAI comparison

The [Chat Completions create reference](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) lists frequency/presence penalties and token-ID logit bias; support still depends on model. It documents `n` but says newer models reject an explicit `n`, even 1. Multiple supported choices incur charges for all generated tokens. Thus an OpenAI-compatible schema is not a provider/model capability guarantee. Token bias is not a general multi-token phrase ban.

### Practical choice for this app

Keep one main response by default. Do not add a penalty knob until the chosen model's documentation allows it and a separately authorized small experiment justifies it. A future `n=2` experiment requires consuming all indexed choices, separate per-index streaming buffers, scoring whole JSON objects and reserving worst-case budget. One request with two outputs is still extra inference and billed output; it is not free.

Generating two full candidates **inside one JSON response** is another possibility, but consumes additional output tokens and the current 700-plus-guest-token budget was not designed for that. A lightweight list of move IDs before rendering can provide variety more cheaply. Neither method guarantees independent candidates.

For a conditional rewrite with trigger fraction `q`, request count is approximately `1 + q` before suggestions, and cost is `C_main + q*C_rewrite`, not simply extra output tokens: the rewrite resends substantial context. The current separate suggestion call adds `C_suggestions` when enabled. Bound all additions by existing caps; never retry an uncertain billed outcome. No prices or live cost savings were asserted.

## Player authority: what frontend mechanisms do and do not establish

[SillyTavern Author's Note](https://docs.sillytavern.app/usage/core-concepts/authors-note/) supports chat-scoped insertion at chosen depth/frequency. [World Info](https://docs.sillytavern.app/usage/core-concepts/worldinfo/) supplies selective context but explicitly does not guarantee its appearance in output. Impersonation generates text in the user's role; it is a useful analogy for player-side suggestions, not permission to commit those suggestions as player actions.

For this app, preserve a clear order: owner policy and consent/profile limits; player stop/slow; accepted current-scene narration/game actions; character reactions and provisional plans. Historical claims remain attributed claims. A character may react negatively without rewriting what happened. OOC handling must distinguish authorized scene direction from private admin information. Only selecting/submitting a suggestion makes it a player action.

## Looked at, rejected or deferred

- **[UKPLab/llm-roleplay](https://github.com/UKPLab/llm-roleplay)** — Apache-2.0 ([license](https://github.com/UKPLab/llm-roleplay/blob/92b3950dc49df78a6ee0ae36f7b6d064921d921a/LICENSE)); 2025-08-22, `92b3950d`. Inspected `llm_roleplay/actions/dialogue_generator.py::DialogueGenerator.generate`: it orchestrates inquirer/responder generation and regeneration attempts. Useful simulation research, but not an inspected zero-extra-call lifecycle for revising a fictional partner's intentions; do not import its retry/generation loop.
- **[LeviTheWeasel/rp-benchmark](https://github.com/LeviTheWeasel/rp-benchmark)** — its [README license section](https://github.com/LeviTheWeasel/rp-benchmark/blob/9bc5100c300e16a4acef94f0e8bfabf342a10da2/README.md#license) declares CC BY-NC 4.0; GitHub metadata did not identify a standard repository license file. Not a permissive software-code recommendation: ideas only, no code/rubric copying. Active 2026-10-10, `9bc5100c`. Inspected `analysis/scoring_rubric_v2.md`, `lib/failure_modes_r5.py` and `pipeline/analyze_behavioral_metrics.py`: context-dependent character flattening and temporal failures are useful evaluation categories, but its model judges add calls, and the behavioral tokenizer uses ASCII letters, unsuitable for Hungarian. Per-response bigram diversity does not detect a paraphrased demand across turns. Do not equate its leaderboard with evidence for this app.

- **[RisuAI](https://github.com/kwaroran/Risuai)** — GPL-3.0 ([license](https://github.com/kwaroran/Risuai/blob/996a5535fdb4629258331955982693a74ea209de/LICENSE)); active 2026-11-22, `996a5535`. Inspected `src/ts/process/group.ts::groupOrder` and `triggers.ts::runTrigger` (conditions, system-prompt insertion, impersonation and stop effects). Useful but overlaps ST's selected mechanisms; executing arbitrary trigger scripts or importing a frontend is unnecessary. Ideas only.
- **[Open-Theatre](https://github.com/johnnie193/Open-Theatre)** — license **unverified/unknown**: no repository license identified in the inspected tree; 2025-10-20, `a3cb1244`. Its [director prompt](https://github.com/johnnie193/Open-Theatre/blob/a3cb12446b55e192e5fdb4326989cd8d021dfe5b/prompt/prompt_drama_v2_eng.md) exposes plot-chain progress and next actor, but explicitly permits ignoring “disruptive” player interventions. Do not adopt that authority model. Only high-level ideas; do not treat source availability as an open-source license.
- **[CAMEL](https://github.com/camel-ai/camel)** — Apache-2.0 ([license](https://github.com/camel-ai/camel/blob/c9f270d06b80d408809ff4553557a7f5ec4aef64/LICENSE)); active 2026-11-23, `c9f270d0`. Inspected `camel/societies/role_playing.py::RolePlaying`, including critic-based `reduce_message_options`. Extra agent/critic turns serve task collaboration; they add cost without a demonstrated fix for guest voice, scene authority or Hungarian long-form RP.
- **[Letta V1](https://github.com/letta-ai/letta/tree/archive)** — Apache-2.0 in the inspected main repository; current main became a redirect on 2026-10-18. Do not integrate the retired server. Current harness memory revision ideas are covered above; the older block/fact split was already partly studied locally.
- **Text-generation-webui's DRY/XTC route** — no separate adaptation proposed: sampler access remains unavailable on hosted Grok. The original [DRY contribution](https://github.com/oobabooga/text-generation-webui/pull/5677) is provenance linked by the upstream ecosystem; no code or license reliance from that PR was needed. KoboldCpp supplied the inspected implementation.
- **ChatDev-style alternating worker agents** — deferred as an architecture, not a separately verified repository recommendation: a software-team handoff protocol is not evidence that a guest needs to speak or has an independent desire. ST's local scheduler is the cheaper relevant pattern.
- **Façade-like drama management / Inform-style IF** — the relevant transferable mechanism is conditional, remembered story actions. Ink supplied directly inspectable maintained MIT code for that purpose; no unverified Façade source or license claim is made.
- **AI Town, Generative Agents, Covel** — intentionally not re-recommended: goals, appraisal, reflection/memory and decay already have local implementations inspired by them. This report proposes action lifecycle and revisable evidence linkage beyond those existing pieces.

## Suggested implementation order, if separately requested

First capture the offline baseline and annotations. Then add scene/action lifecycle and usage-aware eligibility with rewind-safe state, followed by event-conditioned tactic reconsideration and independent guest/group contributions. Refine lexical/semantic guard diagnostics within the current rewrite budget as support, preserving existing group speaker selection. Fold interpretation revision into the existing save-point call before introducing more persistent emotional consequences. Keep controls independently switchable for comparison. No framework migration, automatic new character, live memory correction, API experiment or implementation is part of this report.
