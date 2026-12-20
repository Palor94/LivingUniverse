# Development plan

**Target platform · 2026-12-19.** Play and the studio run exclusively on the owner's Windows laptop. Check the desktop interface at normal and reduced window sizes, including keyboard navigation and zoom. Earlier mobile milestones are retired. See [the platform decision](DECISIONS.md#2026-12-19--laptop-only).

## Creative direction · revised 2026-11-28

The owner wants a persistent, sex-focused gay world with the playful depravity of *Robin Morningwood Adventure*. The design question for a place is “What can Palor discover or do here that he would come back for?” Sex can initiate a story, be the point of an evening, and change what a later encounter means. Personality and visual identity make the choice of partner matter. The owner also wants Codex to originate ideas and help them learn software development through working experiments. [Project vision](PROJECT_VISION.md) · [Living-character priorities](docs/ELO_KARAKTEREK_TERV_2026-11-21.md)

Grizzly Gamer Studio connects erotic play to several ordinary RPG actions. Spending time with villagers builds affinity, a strip game has collectible cards, and personal items open erotic memories. The principle worth adapting is that the player can *do* something sexy while exploring. Living Universe's own reward can be an experience with a particular man, a shared object, an invitation or a changed relationship. The shared-activity design already favors spending game time over managing currencies. [Developer's description](https://grizzly-gamer-studio.itch.io/robin-morningwood-adventure) · [Shared activities](docs/TERV_TEVEKENYSEGEK_2026-11-24.md)

### What the current project can carry

Read-only catalogue and approved-map check on 28 November. All 82 enabled travel and town stories are tagged `sexual`, which describes the most explicit available branch. There are 21 recorded runs, 18 finished. These stories use one-off characters. The separate persistent story-thread table contains zero rows. The game already has eligible in-person pair and group scenes, participant-specific preferences, clothing and position continuity, a matching-media selector and a record of shared occasions. Adult Play is already on by design. General shared activities deliberately exclude intimate activities. The background world engine was off at inspection. A first encounter can therefore be built around a deliberate visit, using the existing intimate Play route and authored story threads. [Travel stories](app/play-stories.mjs) · [Activity catalogue](app/play/activities.json) · [Intimacy progression](app/play/intimacy-arc.mjs) · [Story threads](app/story-threads.mjs) · [Shared occasions](docs/SHARED_ENCOUNTERS.md)

### First playable milestone · Outdoor encounters

**Actual Play follow-up, 29 November.** The shore now opens a non-explicit “best spot on the beach” exchange: challenge his claim, tease his sales pitch, admit the company matters more than the view, stay with the group, decline, or choose someone else. The partner's own profile supplies his voice. Recorded branches produce distinct return suggestions and scene direction across shore/reeds; an ordinary goodbye preserves the earlier choice. Only witnesses share the callback. Active intimate scenes yield to the existing dialogue route. This is integrated in `app/play/beach-encounter.mjs` and `app/play/venue-episodes.mjs`, not the standalone scripted trial. Fifty-six focused mock-provider checks passed, including seven new HTTP branch tests. Live-model story quality still needs a playthrough.

**Playable update, 28 November.** Gárdony's shore and reeds now share callbacks to Palor's actual words. The Káloz hideout has a two-round wager with a role reversal and a freely typed stake. The forest car park has a choice between the cars and the woods. At Duna Szauna a regular who played a round can offer his old locker key in the cabin or changing room. Palor can take it and show it to him on a later visit. Shared callbacks require everyone in the conversation to have heard the original line. The existing travel invitation handles moving together. Ending a conversation with a recorded venue choice opens an optional private playtest note. The next creative check is the owner's comparison of two visits from the same save, especially the Hungarian voices, pacing and reason to return.

The owner chose Gárdonyi nudi, the Káloz hideout and the forest parking area in Káloz határa for the first release. Gárdony has two playable spots. The shore offers room on a towel and the reeds offer the choice to be watched or find privacy. At the hideout, Palor can open with a round of *Mondd vagy mutasd* and give the other man the next question. At the parking area, he can ask whether to stay by the cars or walk into the woods. Each invitation goes through the regular conversation choices. The player can use their own words. Continuing the walk together uses Play's normal travel invitation.

Four new adult seeds frequent Gárdony, five visit the hideout and four visit the parking area. Each has five weekly appearances. Each destination has two 45-minute visits by established characters in the first in-game week, one local and one from a neighboring town. These visits happen even when Palor is elsewhere. Each place also offers a 40-minute activity that can draw a free visitor from the same town or a settlement within 40 in-game driving minutes. A sighting can turn into recognition on a return visit. The four room assignments, cast and schedules live in the private catalogue.

**Next playable trial.** At Gárdony, follow the same man from an afternoon on the shore to an evening meeting in the reeds. Compare staying with the group, leaving together and turning down the invitation. On the next visit, check which man remembers the exchange and what a bystander could actually have seen. At the hideout, try a second round where the other man sets the wager. Keep the line he chose and the player's answer available for a later rematch. A persistent score and a keepsake for a later rematch are future work.

### Playable venue · Duna Szauna after hours

The existing Budapest regulars who are scheduled at Duna Szauna use the jacuzzi in the evening and the cruising corridor at night. A visit already assigned to a particular room keeps that destination. In the corridor Palor can invite a man to play *Mondd vagy mutasd*, suggest the private cabin or go back to the water. In a group, the three opening choices address the men together. Invitations and replies use the normal conversation, relationship, travel and memory systems. The changing room and private cabin have their own openers. Random visitors use the social rooms.

The four rooms, repeat attendance and opening choices were checked with the existing catalogue on an isolated game clock. The wager is played through dialogue. The quality of a whole live-model evening, its ending and a later rematch remains a playtest.

**Something to play.** Try an optional two-round house game called *Mondd vagy mutasd* (“Say it or show it”). One man offers two things he'd enjoy tonight. Palor guesses which he would pick first and can offer a wager of his own. The man reveals his answer through a line or a move he chooses. Then the roles reverse and the player sets Palor's answer. Guessing right earns the next dare. A wrong guess can be flirty, funny or the start of a better counteroffer. The men can also skip the game and ask for sex directly. This gives knowing a partner a playful use, and a return visit a reason to feel different.

**The payoff.** Taking up an invitation leads to a playable sex scene on that visit. Give each man a distinctive way to initiate, respond and change the pace. Let an agreed choice actually happen. A man can want sex while declining a particular role or partner. In a threesome, the two other men can act toward each other and address Palor separately. Build toward a climax when the participants take it there, allow an earlier ending, and give the aftermath a voice and a little time. The player can type freely throughout.

**The return.** One possible parting gift is the regular's old locker key, offered as a joke and an invitation to a rematch. The key can cue a private callback only after he actually hands it over. If Palor chose the other man, a different continuing relationship follows. If he declined, he can still visit the bathhouse without being pursued over that decision. Someone who saw Palor leave the corridor knows only that much. Start with a witnessed exchange stored by the existing narrative systems. A new inventory or public reputation system can wait.

### Build order and evidence for moving on

1. **Make the offer visible in one venue.** In an isolated save, use the actual rooms, two existing eligible fictional adults and available presentation assets. Author one invitation, two distinct erotic routes and a clean exit. Put the opportunity where Palor can notice it during a normal visit. Keep it available with background simulation off. A first-time player should be able to discover it without knowing which words make the model switch modes. Use the existing relationship stages for named men. A broader casual-sex rule for named strangers would be a separate design decision.
2. **Play the pair and group routes all the way through.** Start both from the same saved evening. Try a direct yes, a change of role, and a stop. Inspect the Hungarian lines where the men take initiative, the action progresses or the scene stalls. Check who spoke and acted, whose clothing changed, and whether the visuals fit the actual people and room. Measure time to first readable text on the intimate route. Judge the erotic payoff, humor and desire to replay from the scene itself. The offline checks are a baseline for mechanics. A paid provider comparison would need its own bounded approval.
3. **Return on another in-game day.** Replay from the same starting state with a different partner choice. The later greeting or invitation should differ in a way Palor recognizes. A third man's knowledge should differ according to what he actually witnessed. Rewind and confirm the unused branch leaves no souvenir, memory or invitation. This is where the café, “our usual,” breakfast and the social circle earn their place in the game.
4. **Give a second place a different erotic culture.** Gárdony's nudi and Nádas suggest a more social summer route. Try an original opt-in dare among adult regulars who enjoy being watched or watching, with the choice to slip away together. Use the existing seasonal schedules and location restrictions. Test whether a player would choose Gárdony for a different kind of evening. Only then expand to recurring themed nights, personal souvenirs or further venues. [Gárdony cast and place rules](docs/DEZSO_GARDONY_NAVIGATION_2026-11-27.md)

### What prior work teaches us

- **I misranked the goal.** The owner had already described varied, explicit pair and group sex as a primary purpose on 25 November. The café proposal captured social memory but put the least erotic example first. Future pitches should say what the erotic opportunity is, what the player gets to decide and why this partner or place makes it interesting.
- **We sometimes turned personality into an obstacle.** In the Dani/Béla review a specific refusal was valid, while a wider grievance about Palor was mistakenly saved into several places and affected later dialogue. Preserve the precise refusal and advance the alternatives the participants actually want. Check the next encounter as well as the current reply. [Recorded correction](DECISIONS.md#2026-11-24--danis-stored-stance-from-the-mosdó-scene-corrected-automatic-intimate-mode)
- **Scene-state labels and green tests overstated the experience.** I rechecked the two saved Grok 4.7 trial reports. Across 24 scripted turns, 22 had a recorded time to first text. The median was 22.4 seconds and seven recorded waits reached 30 seconds. The group stayed in opening for six consecutive turns. These are historical measurements on one model. Review the actual lines and responsiveness of the intended route before selecting a provider or calling the experience finished. [Original intimacy work](DECISIONS.md#2026-11-25-continuity-for-intimate-play-scenes) · [Dialogue comparisons](docs/CONVERSATION_MODEL_VALIDATION_2026-11-24.md)
- **Content counts hid a missing connection.** A story tagged sexual can end differently, a marked conversation can mean undressing, and a completed sprite pack says little about what a player can do at the venue. Judge a complete visit and return. Use existing bodies, clothing states and art first. Commission a missing asset only when a specific playable moment needs it. [Meaning of shared-scene markers](docs/SHARED_ENCOUNTERS.md) · [Visual identity](docs/VISUAL_IDENTITY.md)
- **Learn what the player enjoys without flattening the cast.** Compare two versions from the same save and keep the owner's reason for preferring one in development notes. Reuse encounter structures such as an invitation, a reversal, or a rematch. Each man's wording and choices come from his own profile and experience. Try the structure with a different temperament before promoting it to a general pattern. The reference game, the player's taste and an in-world character's desires are three distinct sources of design information.

### Supporting prototype · An evening in someone else's circle

This is a design proposal. The owner previously picked idea 11, that relationships should be visible within a social circle. Individual courtship, place-aware scenes and configurable invitations already have implementations. The new work would let a later group invitation or encounter take a different shape because of something a particular friend actually saw. Group members can enjoy each other's company while Palor decides whether to join in. [Courtship and invitations](DECISIONS.md#2026-11-27-ideas-4-8-and-9--courtship-places-and-npc-invitations) · [NPC relationships](docs/NPC_RELATIONSHIPS.md)

Try one café, two existing men and two visits in an isolated save. On the first visit, one man makes room for Palor. Palor can join their friendly argument, flirt, or go on with his day. On a later visit, the man who saw Palor join might pull out the third chair and restart the argument where they left off. If Palor left, the two still have their own evening. If there was also a private conversation, its contents belong only to its participants. These are illustrative possibilities. Use the men's own voices, the actual cast and existing room art when trying the scene.

Start with two short Hungarian versions of the return visit from the same starting save. Compare how it feels when the earlier choice matters. The factual checks are who was present, what each man could know and whether the depicted man fits the room. The creative check is whether the player can describe why this invitation came from *this* man and has a reason to stay or return. An open-ended answer, leaving early or pursuing a friendship should each lead to a coherent evening. The existing synthetic consequence-chain test provides a technical baseline. [Narrative pilots](tests/narrative-pilots.test.mjs) · [Shared encounters](docs/SHARED_ENCOUNTERS.md)

**First comparison, written on paper.** On the first visit, in front of both men, Palor tried the espresso and said “Ezt csak cukorral lehet meginni.” Both alternatives below start when he returns and the three see one another. These sample lines are fictional design material.

- One man says, “Hoztam cukrot is. Kérsz egy kávét?” This is attentive and suits someone who shows affection through small practical gestures.
- One man silently slides the sugar bowl towards Palor. His friend pulls out the spare chair. “Egy kortyot cukor nélkül. Ha fintorogsz, én fizetek.” This version turns the same memory into an invitation and gives the second man a stake in the scene. Palor can tease him, taste the coffee or keep walking.

I would try the second version first for a playful pair and keep the quieter one for a different temperament. If the men would feel interchangeable after swapping their lines, the scene needs another pass.

### Other ideas worth trying

- **Our usual.** When two men explicitly decide to repeat an activity they enjoyed, let either suggest it later in their own words. Their next meeting can acquire an inside joke, a favorite table or a different destination. Start with one shared activity and one freely declined invitation. This adds a tradition the player helped create to the existing activity catalogue.
- **A night with a morning after.** Let the player linger over breakfast, leave early for work or ask to meet again. A future greeting can reflect the actual goodbye. This gives a friendly or intimate evening an aftermath with its own tone. Try two endings and one later encounter with the same man.
- **What is happening nearby?** Let an ordinary map visit offer a small playable choice drawn from what Palor can see or has been invited to. For example, stop at the café with the two men by the window or carry on to a planned swim. An offer should say enough for the player to decide without revealing anyone's private plans. Try one street with two places that can actually be entered.

### How Codex should carry a planning session forward

**Local play observation, 28 November.** The desktop **Fejlesztési feladatok → Palor megfigyelője** panel shows recent decisions and completed actions, the local model's preferred explanation, a rival explanation, and a question for the next playtest. Evidence links open the actual source entries. Eligible events trigger a local analysis after 90 seconds without another recorded action. The installation uses the existing CPU llama.cpp runner and Aion RP model. The model ranks evidence-bound interpretations. Reports remain creator data and follow the active timeline. The observer does not send reports to an external assistant or create tasks.

**From a report to a playable idea.** Choose **Játszható ötlet kérése** on a current or previous report. The editable Hungarian prompt carries its cited events, both interpretations and the playtest question. Individual playtest notes can be added in the preview. Copy the text and paste it into ChatGPT or Claude to request one scene, a consequence on returning and two variations to compare from the same save.

1. Read the active in-app task, the latest relevant decisions and the [central development Page](https://chatgpt.com/space/page_771b1d638e648191934c46d22a56ff2b). Use the shared LU task list for execution. Date the evidence when an old task note and the current build differ.
2. Start with something the player would enjoy doing or discovering. Explain one idea you recommend, the smallest playable version and what makes it different from the current experience. A good scene from play is as valuable a source of ideas as a frustrating one.
3. Compare two plausible versions using the same starting scene. Use saved or synthetic scenes where possible. Keep a second, unfamiliar situation to see whether the improvement travels. Judge factual continuity and visual fit separately from Hungarian voice, surprise, pace and the owner's taste.
4. Close with what worked, what evidence changed the recommendation, and which idea now deserves the next session. Record established decisions in the existing decision log and actionable work in the LU task list. Keep creative hypotheses clearly identified until tried. A player's design feedback belongs to development. Characters learn only through events each could experience or hear about in the fiction.

The November review found a useful example. On the same eight opening player messages, a recorded dialogue experiment reduced marked stage directions from seven replies to one. The character also invented personal history. Better rhythm and reliable characterization are separate outcomes. In the new review, 75 synthetic checks across ten focused test files passed, including the later-scene consequence chain. The proposed café experience still needs a playable comparison and a taste verdict. [Recorded comparison](docs/CONVERSATION_MODEL_VALIDATION_2026-11-24.md)

## Media-library phases requested by the user

Phase 1 implemented: page-scoped checkbox/Ctrl/Shift selection, additive bulk character assignment, additive tags with explicit tag removal, explicit categorization completion, status filtering, and a fixed filtered sequence with save-and-next/previous. No physical file operations or canonical changes occur in these bulk actions. Completion is persisted in one additive table and included in exports. See README for use and migration rollback.

Phase 2 implemented: mandatory folder preview/confirmation with counts and representative samples; metadata-based scan reports; retained missing/unavailable records; staged possible moves and explicit path relinking or import-as-new. Current canon is fingerprint-checked before relinking. Two additive observation tables are included in backups, with rollback scripts.

Phase 3 implemented: optional folder-scoped or collection-wide SHA-256 analysis, browser-local versioned dHash image fingerprints, cached results invalidated by live file metadata, and paginated manual exact-group/similar-pair comparisons. Windows cloud recall flags gate uncached reads unless downloads are explicitly enabled. No automatic file or metadata merging/deletion. Crops and substantially changed generations remain a limitation of the initial visual hash.

Phase 4 implemented: custom grouped vocabulary, stable tag IDs with editable names/groups, single-item and additive/removal bulk labels, structured filtering/search, and explicit legacy-text mapping that retains original text. Optional structured labels remain separate from character links and canonical reference approval. Additive migration and export support preserve older data.

Phase 5 review foundation implemented: optional local approved-reference hash suggestions with provenance, manual multi-character additive acceptance, rejection/reopening, separate human face/body feedback, suppression of repeated rejected evidence, stale-evidence checks, and export/restore. This baseline is not AI recognition. Local learned encoders, local vision-language models, and external APIs are compared in `docs/ASSISTED_SORTING.md`; actual AI model selection, a held-out benchmark, and provider connection remain pending the user's preference. No external upload, paid call, model installation, automatic assignment, or canon mutation is enabled.

Owner policy lock (2026-11-06): full machine auto-canon is authorized under
`docs/AUTO_CANON.md` (per-person crops for multi-character shots; hard abstain
rules; numeric gates unset). This does not enable a writer, model, or upload.

Vision engine lock (2026-11-06): OpenAI `gpt-6.1-sol` for world-v1 tagging and
identity-v1 compare (`docs/VISION_ENGINE.md`). In-repo estimate/trial CLI and
gates landed; bulk library runner resume and live auto-canon writer remain next.

## 1. Character identity library: first useful prototype

Implemented in the first local build: editable characters/profiles, folder discovery and explicit assignments, shared media, sorting inbox, tags and notes, directed relationships, per-character reviews, versioned canon, reference integrity checks, side-by-side reference comparison, export/restore, and a laptop launcher. Integration checks cover persistence, canon boundaries, shared assignments, missing originals, video range delivery, and restore. Face/crop tools, richer feature fields, duplicate reconciliation, and bulk individual selection remain later increments.

- Create and edit characters with stable IDs and intentionally incomplete profiles.
- Catalogue selected existing images without moving originals or assuming approval.
- Tag face/body, expression, angle, clothing, and other user-defined features; allow multiple characters and character-specific regions in one image.
- Draft, approve, and inspect versioned appearance profiles and reference memberships.
- Import externally generated results; approve, reject, rate, and annotate each depicted character separately.
- Compare references and outputs side by side, including full-body views.
- Export and restore the catalogue, canon history, review history, and media manifest.

Acceptance: changing a name preserves links; approval survives restart; rejecting an output leaves canon unchanged; approving an output does not promote it; a canon revision leaves earlier generation records intact; missing media is reported; backup restores working links. Confirm those behaviors with focused integration checks when implemented.

## 2. One reference-aware image provider

Implemented foundation (2026-10-28): optional OpenAI/xAI/Sogni reference-edit adapters,
exact approved revision/hash selection, immutable multi-character manifests,
private per-run upload/cost approval, asynchronous attempts, recoverable verified
registration, receipts, withdrawal, MCP tools and private review. Providers remain
disabled until locally configured. Native host handoff is unverified. See
`docs/IMAGE_GENERATION.md`. Live provider access and the held-out identity benchmark
below remain to be evaluated with explicit user authorization.

Desktop Sogni workshop (2026-10-28): a character dossier tab now supports scene
input, approved-reference selection, preview, separate upload/cost approval and
generation, polling, run history and opening saved outputs for review. It uses
the same protected generation service and adds no schema migration or automatic
canon approval. Desktop controls retain prompt/selection drafts while navigating
and retain request keys after an ambiguous preparation response.

Implement capability discovery, explicit reference selection, cost preview, and a complete generation manifest. Evaluate Pákozdi on fixed held-out scenes spanning views, expressions, clothing, and body visibility. User review determines whether the provider is useful. Record rejected attempts and cost per accepted result.

## 3. Improve consistency based on evidence

Compare reference conditioning, regional edits, and supported character LoRA training against the same benchmark. Preserve dataset versions and separate held-out references. Add advisory visual comparisons without automatic canon promotion.

## 4. Multiple characters and video

Add per-character spatial bindings, confusion checks, approved scene keyframes, and timestamped video feedback. Benchmark identity under motion, occlusion, and camera changes before presenting the feature as reliable.

## 5. Broader living world

Extend relationships, conversations, memory, knowledge boundaries, locations, and timelines around the same stable character IDs. Visual identity remains part of every relevant milestone.

## 2026-10-29: Structured character profiles

Implemented source: shared extensible ghost template, field review, provenance and visibility, legacy-text proposals, JSON AI workflow, MCP read/proposal tools, conflict protection and export/restore. See docs/GHOST_PROFILE.md. Concrete subjective memories, selective scene context, story clock, background-event reconciliation and dynamic character state remain subsequent phases.

Reference retention update (2026-10-29): explicit reference removal now scrubs historical reference memberships, associated reasons and proposal copies. Completed generation manifests and offline backups remain separate. Covered by reference-retention and catalogue integration tests.

2026-10-29 user correction implemented: separate non-playable template character; remove per-character Ghost tab; integrate shared fields, accepted values and download/upload controls into regular desktop profiles. Template additions appear empty for all characters.

2026-10-30: Shared anatomy/appearance_detail field guidance now covers the supplied A–D checklist; full-generation package version 2 exports the current shared guidance. Existing field values and canon remain unchanged.

2026-10-31: authenticated admin one-click crop saving atomically adds an approved, independently identified reference and reversible attributed revision history. Multiple approved crops per source/character flow into plugin reads and generation inputs without replacing prior references.

## 2026-11-06: MCP living-world upgrade streak

Ship as separate working increments in this order. No auto-canon, no invented biographies, no continuous simulation, no female character creation. Later items (compare widget, locations, multi-character binding, identity benchmark) stay outside this streak.

| Step | Feature | Size | Status |
| --- | --- | --- | --- |
| 5 | `get_reference_coverage` | Small | Implemented: present/missing approved roles from current canon only |
| 6 | `fill_gaps_only` on profile propose | Small | Implemented: refuses non-empty saved fields |
| 7 | `get_image_generation_summary` | Small | Implemented: status counts, estimated/actual cost totals, recent receipts |
| 4 | `submit_generation_feedback` | Small–medium | Implemented: append-only face/body feedback; never canon |
| 1 | `get_scene_pack` | Medium | Implemented: perspective pack with knowledge boundaries |
| 2 | Event + memory proposals | Medium–large | Implemented: `propose_story_event` / `propose_character_memory` (+ apply tools) |
| 3 | Story clock + next-scene candidates | Medium | Implemented: `get_story_clock`, clock propose/apply, `get_next_scene_candidates` |

Migration `025-mcp-living-world` adds generation feedback, character memories and MCP proposal tables. Covered by `tests/mcp-adapter.test.mjs` and `tests/mcp-living-world-streak.test.mjs`. Restart the app/tunnel and refresh MCP tools to discover the new surface.

Deferred after this streak: compare widget, session→memory helper polish, location MCP tools, multi-character scene binding, identity benchmark runner.

## Status 2026-11-12

The current roadmap is `docs/NEXT_GEN_PLAN_2026-11-11.md`. Done since: Phase 0; thumbnails and
compression (1.1, 1.2); memory recall, running summaries, promises (2.1–2.3); beliefs and gossip
(2.4, 2.5); game clock (3.1, real time plus actions); invitations (3.3);
face identity suggestions and reference checks in the app (toward 5.1). Open: profile storage split
(1.3), lazy i18n (1.6), schedules (3.2), story threads (3.4), timelines (3.6), body identity method,
benchmark lock-in of the auto-canon gates (owner).

## 2026-11-22: Five living-character follow-ups

Implemented the 30-situation offline conversation matrix; six evidence-bound social experience classes with personality-specific readings; six separately tracked directed relationship changes; a fully tested news/relay/later-scene consequence chain; and three synthetic free-text narrative pilots with nine paths. Group prompts now recall each participant's memories. Private hidden events, dimension/knowledge conditions, attributed receipts, migration backup, export/restore and rewind/undo are included. Details and limits: docs/LIVING_CHARACTERS_FOLLOWUP_2026-11-22.md. The complete legacy story-engine replacement and paid-provider reply-quality measurement remain later work. Windows validation: 576/578 tests, the same two pre-existing image-related failures.


## 2026-11-23: Directed NPC relationships

Applied/accepted world events can now produce evidence-bound NPC-to-NPC changes across the existing six dimensions, using the shared fact gate. Own intention prompts, GM context, Creator pair/evidence display, optional pair-targeted hidden conditions, rewind/undo and export/restore are covered. No new provider call or historical backfill. Details and conservative recognition limits: docs/NPC_RELATIONSHIPS.md.


## 2026-11-23: Schedule and clock consistency review

Reviewed all 74 active NPCs, applied 44 source-backed additions without replacing existing schedule cells, and retained an explicit flexible routine where the owner requested it. Added stale-source/version protection and transactional approval. Clock follows committed/restored state; explicit rewind and safe undo now move the actual clock consistently. Real-response baseline completed with documented relevance failures; reliable automatic body identity remains unproven after the bounded local trial. Perception uncertainty/imperfect recall is deferred by the owner. Details: docs/REMAINING_TASKS_REVIEW_2026-11-23.md.

## 2026-11-23: Conversation relevance and next body candidate

Preserved the existing voice reminder while adding current-question priority across one-to-one, phone and group prompts; goals and example lines must not replace an answer. Corrected Grok 4.7 to supported low reasoning. Owner approved a finite synthetic comparison under $0.90; no live model switch or uncertain-call retry. Full code checks: 622/622. Public body-download cap now 5 GB. SAM 3D Body's pinned source is staged locally; model access awaits Meta review and CPU portability on this Windows/AMD host remains unproven. Details and exact result/limitations: docs/CONVERSATION_MODEL_REVIEW_2026-11-23.md.

Later: corrected v2 prompts tested in the requested 2-model × 2-instruction-language pilot. 100/100 replies, $0.46144635 under a separately approved $2.20 cap. Grok 4.7 low passed 5/5 promise distinctions and 4/5 knowledge checks in both languages; English controls did not clearly improve quality. Current live settings unchanged. Test complete; model-selection decision and broader real-world/multi-turn reliability remain separate. docs/CHAT_LANGUAGE_COMPARISON_2026-11-23.md. SAM access was subsequently granted; checkpoint transfer/runtime validation remain pending, with no private uploads or identity pipeline change.

## 2026-11-24: Clothing continuity

Implemented conversation-local clothing state and a Play details panel for one-to-one,
groups and temporary guests, with evidence gates, stable IDs and persistence. All
756 tests passed and guarded restart activated it. Paid live-model quality remains
unverified; global wardrobe and group undo are outside this change. See
`docs/CLOTHING_CONTINUITY.md`.

## 2026-11-25: Shared occasion history

Implemented source-linked per-partner recorded-scene totals, first/latest dates,
group participation and intimate-scene markers in relationship details. Read-only
and rewind-aware; no model call or biography inference. Full checks: 757/757.
See docs/SHARED_ENCOUNTERS.md.
