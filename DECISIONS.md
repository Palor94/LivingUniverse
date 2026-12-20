# Decisions

## 2026-12-20 — Choosing a portrait before a Play conversation order

Rank eligible approved face crops by agreement across distinct originals, separation from other characters and view quality before freezing a new order. A figure can corroborate an appearance or supply a consistent version of the requested outfit and expression. It cannot choose an approved portrait, become canon or establish body fidelity. No additional reference slot, paid request or model change. Keep the local audit outside the media tree. [Method, measurements and limits](docs/PLAY_ARCAZONOSSAG_2026-12-20.md).

## 2026-12-20 — Face fidelity in Play conversation snapshots

For Seedream 5.5 snapshots, bind each face, build and outfit to the corresponding name and input number. Give both faces more room when the scene allows. Respect explicit camera, pose and action constraints. Keep the existing InsightFace threshold and both assignment margins. A second approved portrait can flag a discrepancy locally. It cannot raise an insufficient primary score or enter the external request.

For a single request of two to four stills, compare the actual displayed variants locally before manual selection. An advisory highlight requires a unique result with support for every visible actor and no reported contradictions. Preserve manual choice and the existing single-output workflow. No automatic extra generations or canonical approvals. [Comparison and limitations](docs/PLAY_PILLANATKEPEK_2026-12-20.md#arcegyezés-három-új-változatban).

## 2026-12-20 — Play conversation pictures and late delivery

Freeze visible staging and the original line at order time. Keep a placed picture on that line and derive its current display from intervening turns. Use the same display thresholds for catalogue scenes and ordered pictures. Scores describe scene continuity only. Keep local face, body and action evidence separate from approval and canon.

Reuse validated crops within a bounded request cache. Verify the current file and its digest at each handoff. Complete submitted single pictures on the server and notify Play. Status reads and reconnects may never start paid work. [Laptop tests, results and limits](docs/PLAY_PILLANATKEPEK_2026-12-20.md).

## 2026-12-20 — Individual preferences, disclosure and remembered encounters

The shared template adds 15 optional scales and 10 optional text fields. Apply manual weights and prohibitions before considering any overlap. Distinguish shared interests from reciprocal directions. A profile-derived signal never becomes a new approved field. Keep Palor-specific text out of ordinary and group renderers. Personal thoughts can inform eligible invitations and follow-ups, with no change to the message eligibility rules.

Use the active pair transcript and verified feedback to derive confidence and gradual disclosure without mutating anyone's personality. Count distinct closed encounters. Never infer a mutual history from separate experiences or a fantasy. NPC relationships use committed events involving the speaker. Palor remains outside NPC partner exclusion. [Editing and verification](docs/INTIM_SZEMELYISEG.md).

## 2026-12-19 — Intimate profile and partner choice

The shared template adds five optional short text fields. Play keeps their complete accepted text together in a private card for the speaker, including in group scenes. A first flirt can draw on the speaker's own role and tastes. A later manual value or clear takes precedence. Existing, attributable interviews can supply a self-described role, body details and personal preferences at read time. Other sources of short anatomical quotations include the long anatomy and appearance fields. No backfill, approval, inferred measurements or visual canon edits.

The owner wants the men open to intimacy with Palor. A particular limit rules out that choice while leaving room for others. A preference does not switch an established role. A stop still ends the encounter. Private NPC visits and world event validation separately consider compatible roles, shared interests and both participants' limits. A man's own sexuality and attraction guide his intention. The general story planner does not receive his private card.

The [Hungarian profile guide](docs/GHOST_PROFILE.md#rövid-intim-adatlap) explains matching, limitations and the independent synthetic Play interview test. Three text requests were approved for Grok 4.7 under a combined USD 0.16 cap. The first and third replies each matched four requested attributes on inspection. The second request had an uncertain outcome and was never retried. The response check initially missed one first-person role phrasing and was updated and run again offline. Two direct answers are insufficient to establish reliability over a full encounter.

## 2026-12-19 — Returning to a generated scene picture

A placed snapshot stays attached to the line that prompted it. Play can also show it immediately and offer it first under Jelenetkép and Fotó-jelenet while the same situation continues. The server checks the recorded cast, place, clothing, actions, direction and pose across committed exchanges. An omitted posture during unchanged contact can be filled in later. A conflicting posture ends the match. The browser waits for any pending reply before showing the result.

An order for an earlier line stays in history. Existing orders can be checked against the real time the next reply was committed. The current match is calculated on read. No history entry is reassigned, and catalogue pictures keep their single-turn selection rules.

## 2026-12-19 — Visual review of existing scene media

The original count included every catalogue item linked to either participant before checking the other people and the location. The local review covers that fixed set of 459 media IDs. It used 316 image previews and 890 saved samples from 143 videos. A video observation describes one selected sample and supplies its start time. Events between samples remain unverified.

Play stores observations and their provenance separately in `play_scene_observations`. Each entry records the source fingerprint, catalogue signature, cast at review, action codes and a short description. The local inspection populated 416 usable entries. Another 43 have reasons for abstaining because the cast is uncertain or incomplete, a creator label conflicts with the observation, or the picture lacks enough scene information. They remain in the catalogue. The owner’s labels, identity bindings, original captions, visual canon and past turns are unchanged.

Automatic selection and in-conversation searches use the recorded action for a reviewed moment. A prop, another frame of a clip or the location alone cannot establish that action. The director checks the latest observation against the current cast, source signature, available fingerprint and the original file’s size and modification time. The review travels with catalogue backups and is removed on permanent media deletion. Private records, previews and the per-item report stay outside the repository.

## 2026-12-19 — Scene pictures at any relationship level

The owner asked for all scene pictures to be available from the first meeting. The Jelenetkép and Fotó-jelenet buttons and automatic scene selection use the current cast, place, action and state of dress. A previous topic can affect ranking only. Active contact and known participant roles take priority. A location match alone cannot establish an action. A deliberately placed picture of the cast at that place can illustrate the matching clothing state when there is no more specific cue.

An empty search says “Ehhez a helyzethez nincs megfelelő kép.” The game keeps its figures on stage. A catalogue selection expires when the turn changes. Explicit uploads and pictures opened from history retain their separate controls. The album tracks actual displays and reports the number seen. Phone replies, generation permissions, original files and visual canon are unchanged.

## 2026-12-19 — Partner invitations, movement and imagined encounters

A partner in a face-to-face pair can propose another reachable room within the current site. Bind the invitation to the delivered line, origin, destination, game day and a 30-minute game-time window. Only an unambiguous immediate acceptance can move the pair. Check the current map and access on the server. Commit both positions, the clock and the reply in one transaction. Preserve the origin for the player's line and the destination for the reply, including picture inputs. An accepted shared shower can start undressing. Individual garment changes still need evidence. Undo and regeneration guard against intervening travel.

The current speaker's own trusted measurements, shape and preferences may guide the next motion and response to pace. Do not rank partners by measurements. Preserve established contact during a slowdown. In a private adult conversation, a profile-supported fantasy about a roommate can guide the speaker's response to a question about him. The absent person's private record, consent and participation stay outside the scene. Spoken hypotheticals do not establish physical actions or advance the intimate arc.

## 2026-12-19 — Follow-up messages and individual replies

The owner asked to stop unsolicited SMS without a shared reason. A contact level alone never qualifies. One live two-way private Play exchange with a Palor line in the last three game days can support one follow-up after the conversation closes. A current accepted meeting or an open promise due today or tomorrow may justify coordination, but cannot trigger a new invitation on its own. Check the same source again when committing the world round. Keep the existing daily, duplicate, unanswered-message and invitation limits. Player-initiated calls, the inbox and historical messages are unchanged.

The owner limited one speaker's nickname for Palor to a rare “Doki”. Stable speaker IDs select the override. Direct dialogue checks the previous seven own lines. The shorter private message histories remain separate. Existing profile examples and past lines remain intact.

In an active adult pair, an immediate request can guide the character's own movement without recording it as completed. Contact, a stated pose and the requested pace take precedence over a proposed position. A present-tense narrated aftermath supersedes the earlier tempo and does not infer a climax. The speaker's motives and own physical description can guide the visible reply. The game's stop and individual boundaries still apply.

## 2026-12-19 — Intimate descriptions in Play

The owner asked for the current Grok edits to take effect even when the same character already has a separate sexuality entry. From the start of this batch (19 December in Budapest), Play selects the current working text by stable character ID and matching applied trusted MCP receipt. The ledger records authorization and text, without a verified provider label. A later manual field decision or explicit acceptance wins. The change is a read-time selection confined to Play. No catalogue values, approvals, visual canon or past turns are rewritten.

The partner's own description guides rhythm, manner, initiative and the end of the encounter. Current physical contact can affect short-lived estimates in a pair. Size can guide movement when the recorded action involves the corresponding anatomy. It never sets quality, control or the other person's response. Explicit requests, corrections and stopping take precedence. No extra provider call or new persistent score. See [Közös jelenetek](docs/KOZOS_JELENET.md).

## 2026-12-19 — Fixed personalities, responsive encounters

The owner wants the 126 accepted personalities to remain stable. A portrait with all eight authored motive fields is excluded from automatic dialogue growth. Play no longer uses the hypothetical values_shift field to steer a character. The approved text and manual editing remain available. A supported shared experience can inform a later encounter without revising either profile.

Play keeps eight private estimates per participating man within the current in-person encounter. Explicit actions, requests and individual phases outrank an estimate. Previewing a reply does not advance it. The saved turn, audience, stop, move, undo and close paths bound its lifetime. The laptop control selector changes only a scene preference, independent of physical roles and pace. A single lead command can override it for one step. [Play controls and verification](docs/KOZOS_JELENET.md)

## 2026-12-19 — Character motives and company in another room

The shared template adds eight text fields about curiosity, moral self-image, loyalty, exposure, rationalization, risk, possible attachment to Palor and possible change. The existing catalogue uses template revision 9. Individual interpretations are private hypotheses subject to the existing profile review. A possible future action is never proof of a past event. Play selects a relevant cue from a speaker's accepted values and keeps these fields out of public descriptions. The [Grok interview](docs/GROK_INTIM_PROFILOK.md) is a standalone prompt. No external call runs on import or approval.

Play follows the men left in a public social space as game time advances. New introductions establish acquaintance at level zero. Private events and memories belong to the people involved. Returning to the room exposes only the men still free there. A local guessing game can continue in an ordinary conversation. [Gameplay and verification](docs/TARSASAG_MASIK_HELYISEGBEN.md)

## 2026-12-19 — Laptop only

The owner uses Play and all editing tools exclusively on the Windows laptop. This supersedes every earlier phone or tablet requirement, including screen-size checks in development plans. Design for desktop browser windows, the keyboard, mouse and touchpad. Check ordinary window resizing and zoom on the laptop. Palor’s in-game phone, conversations, invitations and messages remain available. Dedicated private approval and import links are unchanged.

## 2026-12-19 — Natural replies when men take the initiative

One invitation gives Palor one decision. The next step can wait for his response. Vary the actual question across visits and avoid repeating a pet name in the immediate follow-up. Keep the speaker's own vocabulary and rhythm. A short answer, a gesture or a joke can stand on its own. A story or a requested explanation can take more space.

Play uses up to five recent lines by the same man in the current conversation to recognize repeated openings, addresses and set phrases. Group members and guests have separate histories. The cue names the habit without quoting private lines. Review looks for multiple independent questions and repeated explanations in spoken text. Stage directions, quotations, short alternatives and requests for detail receive separate treatment. Length alone never triggers rewriting.

In a guarded one-to-one reply, a repeated, detachable address or interjection can be omitted locally. Skip this edit for quotes and structured evidence. A first approach also qualifies for style review. All speakers share one optional rewrite per turn under the existing settings and cost checks. Only the chosen response is committed. A style rewrite must keep the original speakers and the selected leader. An unsuccessful review leaves the first version available, subject to the existing stop and pace rules. No permanent voice or profile data is changed.

## 2026-12-19 — Play initiative across the roster and consequences of encounters

Every meetable adult character can initiate on a real arrival or after waiting. The original sixteen retain their authored voices. Other profiles use their own traits and a stable fallback. Eligibility comes from the current schedule, actual location, audience, recent boundaries and the player's invitation setting. An open conversation elsewhere no longer silences men at this location. The roster check distinguishes an adult's biographical history from present age and leaves uncertain or conflicting current age ineligible. No profile or canon changes are required.

An offer, a reply, an action and a memory each need their own evidence. The first reply can be typed. Reuse that interpretation for the immediate response and commit only with a saved turn. A private exchange, a confirmed shared habit and a directed attraction have distinct audiences. Keep the existing line, event and rewind histories as the source for callbacks. The three-day shore story records actual travel separately. A wager pays out only on the corresponding response.

Quick trips may leave a single optional story at the destination. Starting a run requires a current offer and a click. Location audio is local, initially silent and activated by a user gesture. See the [Hungarian Play guide](docs/KEZDEMENYEZES_ES_TALALKOZASOK.md).

## 2026-12-18 — Scene continuity and suggestion ranking

Version 2 of `scene_state` adds short-lived intentions, directed reactions, seven stages of contact, gaze, orientation, support, reach, left and right hand occupancy and seven independent emotional signals. Updates use the same accepted exchange as the body tracker. Preview, display and corrections do not age signals. A pending reaction takes priority over an optional new direction. Public personality traits can guide the character's interpretation. Only visible facts enter picture staging. Read v1 or earlier pair saves without writing and preserve previously corrected controls.

Preview each suggestion on an independent copy. Reject recognized contradictions before ranking feasible suggestions. The weights out of 100 are situation 25, response 20, physical fit 15, voice 15, intent 10, variety 10 and creativity 5. Prefer distinct directions among continuation, reaction, speech, adjustment, initiative and a creative idea. Retain the old three-slot provider ordering and avoid moving strong buttons under a pending click. No new generation call is needed for these checks.

Store local categorical feedback for accepted in-person pair exchanges in `play_scene_feedback`. Verify selections and edits against the offer and link to active lines, including a prior statement when it matters. Rewind and undo remove the influence of those lines. Keep partner observations separate from suggestion preferences. Read up to 96 recent observations for the same pair and everyday or intimate context. Require at least three observations at this location or six across locations. Style trends require a two-thirds majority. An explicit contrary reaction interrupts a positive run. Do not infer choices retroactively from old transcripts. Include the table in portable exports and restores.

## 2026-12-18 — Shared scene state in Play

The owner asked for persistent initiative and pace control, ongoing actions, requests and their outcomes, individual arousal, physical feasibility and repetition checks. Each accepted in-person exchange stores `scene_state` in the same conversation memo as `scene_roles`, `body` and `intimacy_arc`. Use character IDs for each relationship. Leading, setting the rhythm and being the active partner are independent. The panel can correct the first two separately in a pair without taking a turn. A pause preserves the pair. Closure and moves end the scene.

The response sees a provisional reading of the player's line. The final state is computed from the last committed version and the complete exchange. A later body supplement recomputes from that same base. The character, Palor's suggestion pass, both pages and local alternatives use this context. Pictures retain only current visible staging, frozen by line. No additional generation call is needed.

Old pair saves use their confirmed body and arc plus at most 24 recent public lines, bounded by scene changes. Reading does not edit the save. The next accepted turn or local correction persists the result. The tracker keeps up to 12 requests, 12 current contacts and 24 performed actions. Ambiguous addressees and unobserved phases can remain unknown. See [the Play guide](docs/HELYSZINEK_ES_KOZELSEG.md).

## 2026-12-18 — Roles in a two-person scene

The owner asked to keep the active and passive roles until the scene ends. Play stores both character IDs together in `memo_json.scene_roles` for the current pair. The dialogue and both suggestion pages use that assignment through a kiss, a pause, a change of position and reopening the conversation. A proposed switch or a contradictory model observation cannot reverse the assignment. A narrated switch or a player correction can. Undo restores the previous turn's assignment. Ending the encounter or changing the scene clears it.

In **Eszközök → Testhelyzet → Ki az aktív fél?** the player can select either participant. This local correction does not advance the clock or request a new reply. A legacy scene can use its existing evidence until its next turn or correction saves the two IDs. An unknown pair stays unassigned. Roles belong to this encounter only and do not change a character's profile or canon.

## 2026-12-18 — Arrival on opening a place and independent routines

The owner asked for one action to open a Play destination. That action accounts for travel time once, then shows the arrival scene. Ordinary navigation skips en-route interruptions. Reopening the current place, browsing a map, remote observation and Studio editing leave Palor where he is. Mapped public frontages are distinct Play stops sharing existing outdoor art.

The owner requested all eight routine improvements. Punctuality, overtime, sleep, weather, regular venues, transport, street segments and mutual outings now affect the day derived from the weekly schedule. The local simulation uses clock-relative evidence, including actual late replies, prior visits and social ties. These estimates do not establish financial, ownership or biographical facts. Regular visits and meetings require real game steps. No extra model call, paid service or continuous loop is needed. [Guide and examples](docs/UTCA_ES_NAPIREND.md)

## 2026-12-18 — Overhead towns and scheduled travel

The owner requested a single overhead view for local navigation. Selecting a town in either world view opens its plan. The street is a playable destination with the existing exterior art and a five-minute wait option. The town ID represents the stop and an existing Street/Utca child supplies its catalogue location. This supersedes local camera-mode switching and the December 7 walk prototype. The world view can still use 3D.

Play derives travel intervals from known stops, shift changes and short visits. A traveller occupies one street or an intercity leg at a time. The Creator's daily travel list and current presence use the same calculation. The game retains the saved grids, identity records, images and approval state. [Hungarian guide and examples](docs/UTCA_ES_NAPIREND.md)

## 2026-12-15 — Play continuity and a single forward timeline

The owner retired world rewind. This supersedes the world save point and undo decisions from 2026-11-09. Old inactive records stay inactive and exportable. Backups, manual corrections, visual history and the last eligible conversation turn keep their separate workflows.

Palor’s journal opens with what he experienced or learned. Creator observations stay separate. Private group exchanges use a separate record. Shared habits and the three-day shore story refer back to active lines. A player can request a bounded continuation of one, three or five turns. The client pauses between turns and checks for interruption. Normal model settings and the daily budget still apply.

The image workflow derives bounded traits with Creator precedence, offers eligible rated references by choice, and binds an ordered snapshot to its original place and line. No new model, approval path, automatic canon change or continuous generation was enabled.

See the [Hungarian feature guide](docs/MEGVALOSITAS_2026-12-15.md).

## 2026-12-13 — Observing a character and handing over a turn

The owner can read a character's current activity without moving Palor or teaching him what the owner saw. The current position map expands broad home and work routines into short steps on the game clock. Existing events, specific commitments and explicit hygiene entries retain priority. No background loop, AI call or persistent schedule edit is needed to look. A private shared event requires the recorded participants to be together.

An observation picture is a separate Play order. The server verifies the moment, place and cast again before ordering. Private moments use a face close-up. The selected image belongs to the observed characters and location, with no automatic change to visual canon. In a live personal or group scene a silent turn or a character-led turn advances the conversation once, without inserting a line for Palor.

See the [Hungarian guide and simulation references](docs/MEGFIGYELES.md).

## 2026-12-12 — Play activities, closeness and seated composition

The owner selected four activities only. Arm wrestling, the truck stop signal game, invitation-only house gatherings and the reed trail use regular in-person turns. The conversation memo holds the round, the location and the participants. Moving or changing the group ends the invitation. There is no global competition or campaign.

Intimate gestures address identified participants. Prior shared moments link to active lines, subject to the same audience and affirmative replies. They never assign a new preference, rewrite canon or make a later decision for the character. The stage uses picture-bound seats or a separate speaker portrait. Background light, camera framing and shadows are local presentation effects.

See the [Hungarian player guide](docs/HELYSZINEK_ES_KOZELSEG.md).

## 2026-12-12 — Desktop only

The owner retired the separate phone interface. Play, catalogue editing and sorting are desktop features. The game’s own phone, calls, invitations and saved conversations remain part of the game. The existing private listener serves dedicated review and import links and the authenticated crop workflow. Its root, Play launcher and general desktop proxy are gone. See [private access](docs/PRIVATE_ACCESS.md). This decision supersedes earlier mobile plans and the phone-specific parts of the twenty-point report.

## 2026-12-12 — Shared travel rules and the twenty Play changes

The owner requested implementation of [the twenty proposals](docs/FEJLESZTESI_TERV_2026-12-12.md). The [implementation notes](docs/MEGVALOSITAS_2026-12-12.md) describe the playable paths and verification limits.

The following laptop decision still governs panel layout. All current player clients now use the same local route for previews, joint travel and actual trips once Palor has an origin. This supersedes the earlier restriction to desktop requests. The creator’s editor and legacy API defaults stay separate. Looking through the map, checking unread messages and background preloads leave the inactivity timer alone.

Venue choices remain tied to active, witnessed dialogue. A new encounter does not implicitly start an owner-managed story thread. For groups, each new turn records who heard it. After a split, common summaries and personal recollections use only the lines available to that audience. A group stop invalidates an outstanding reply. Where the next turn depends on a body update, Play finishes that update before it allows the next send.

New dialogue lines retain scene evidence for picture previews. Missing evidence on earlier lines stays uncertain. The album requires a successfully displayed image. Automated figure placement requires separate face and body evidence. Human review of a candidate leaves visual canon unchanged. Existing rules for paid orders, reference approval and real media continue to apply.

## 2026-12-12 — Laptop Play navigation and meeting people

The desktop Play launcher enables **Környék** starting at a viewport width of 900 CSS pixels. The photo stays in view beside an optional diagram of nearby playable stops. The diagram retains positions between steps where the connections permit. Palor’s location, the previous stop, the selected goal and people at each stop have separate markings. A picture marker behind a character moves to an edge only for the current view. Stored door positions and location records are unchanged.

The diagram, name search, map directory and Ctrl+K use the same destination and stable character ID. A local trip follows the playable exits, including entrance redirects, with a choice of one step or the full route. A chance meeting can interrupt a local walk only on its route. Other towns show the available modes and arrival times before the existing travel chooser. On arrival, the selected character’s presence is checked again. A joint trip still needs his acceptance. Opening an itinerary sends no message and spends no game time.

The creator’s room editor retains its own controls and travel rules. See [Play maps, streets and entrances](docs/PLAY_STREETS.md).

## 2026-12-06 — Internal paths, support loads and articulated cycles

The v5 Play preview uses one joint configuration per phase for rendering, arc length and support estimates. Each of the twelve intimate poses has a 24-frame loop. Neutral poses retain the breathing preview. Only explicitly applying a compatible phase updates the current scene. Its normalized phase follows the template and is discarded when staging changes. The current picture and eligible new guide use the selected phase. Previewing, changing speed or pausing does not advance the world or order a picture.

Internal paths are schematic two-region curves in the receiving figure's local frame. Depth is the available model length minus the exterior arc, clipped to the represented path. Missing reach and excess length are reported separately. Explicit profile lengths and mass override drawing defaults. The curves, wall response and segment mass fractions are illustrative, not physiological measurements. The model uses 75 kg if mass is unknown. Vertical reactions conserve load, including transfer between the pair. A residual flags unsupported balance. The model omits inertia, friction, active gripping forces and detailed tissue mechanics.

Fixed samples permit continuous collision checks along the two linear excursions. Each excursion is shortened at the first excessive compression, ground crossing or segment length change beyond 2.5 percent. Moving external detail is clipped at each frame. This is a bounded within-pose simulation. Unverified changes between different poses still cut directly.

## 2026-12-06 — Individual pose fitting, contact surfaces and motion checks

The gallery and eligible current picture guides use fitted-contact-v4. Stable actor IDs order measurements by role. Creator facts in relevant profile fields take priority over approved appearance, public facts and legacy appearance. Ranges use their midpoint. Missing dimensions use drawing defaults only. The local comparison shows both anatomical states at the same scale. Neither becomes a fact about a character or the current scene. No profile prose is copied into dialogue by the fitter.

The fitter adjusts joints, limb lengths, support and contact for each pair. Yielding surfaces share clipping planes. External pelvic components use an estimated midline target. Concealed depth, internal tissues, weight distribution and furniture are outside this model. The one-millimetre checks below cover the original reference rigs only.

The optional motion preview checks moving sphere cores continuously along linear paths and resolves surface contact on each rendered frame. It demonstrates breathing and small load changes. Pose changes use a cut when topology, contact or a swept collision prevents direct interpolation. There is no general path planner. No profiles or canon are changed.

## 2026-12-06 — Every character sprite is a reference by default

The owner designated all existing and future sprites as reference pictures for their assigned character. Include all indexed variants across outfits and poses, excluding missing files and rejected versions. Resolve by character ID, sprite ID and byte hash. Show them alongside approved references and offer them in generation. Select within provider limits, respecting specific wardrobe selections. A sprite does not revise approved appearance, approve a crop, authorize an upload or start generation. Keep original files in place and record selected inputs in the generation manifest.

## 2026-12-06 — Independent private lives and a visual pose library

The owner requested autonomous relationships independent of Palor, followed by more visual poses. This supersedes the invitation-only rules below.

The local simulation follows elapsed game slots during Play and existing world rounds. It has no provider call, new timer or wall-clock override. It uses the existing autonomous adult cast, stable IDs, schedules, known homes, location restrictions and current commitments. A shared public encounter can introduce two strangers. Messages do not move either character. A private date needs an accepted invitation, an available home and a fresh decision by each participant. A date can end with conversation. Each man remembers his own experience. Pair-specific affinity changes independently in each direction and fades over time. It does not establish consent or change profiles.

The initial pacing allows up to four developments per afternoon, evening or night, and one per person per game day. Replies stay open for seven days and accepted plans for ten. These are tuning choices. Events carry method private-life-v1, stay private, follow rewind and appear in the creator's World / Relationships view. The local simulation uses authored scenarios and seeded choices. It does not continuously generate conversations or images.

The two-person Play gallery has fifteen authored joint diagrams. Applying a compatible pose changes staging and the current picture description, preserving the actors and current contact. An outdated selection is rejected. For eligible picture orders with room for a guide, an explicit choice takes priority. Both selected and inferred known poses use the same three-dimensional joints and shared pixel depth buffer (articulated-depth-v3). The v3 rigs are fitted against the rendered solids. Per-pose tests reject any overlap between actors, check non-adjacent parts within each figure, and allow at most 1 mm clearance at designated contacts and supports. The models are schematic. They do not simulate soft tissue, furniture, individual proportions or motion. Legacy learned 2D examples remain a fallback for other positions. Guide provenance distinguishes the two. Preview and selection run locally. No canon, profile, original media, training or provider permissions change.

## 2026-12-06 — Physical continuity, picture descriptions and independent courtship

The owner requested physical continuity first and automatic picture descriptions second, followed by the dialogue issues, relationships independent of Palor and the remaining gameplay improvements.

- Play builds a Hungarian picture description from the current location, present cast, visual details, tracked posture/contact and clothing. Manual corrections take precedence. New completed turns keep their description by line ID. Old lines without a saved description still use their own dialogue. Opening or copying the panel orders no image. Existing image approval, reference and cost rules still apply.
- First meetings can become intimate in person. Telephone interactions remain remote. Each participant can have a separate pace. Repeated objections do not imply agreement. Palor can stop. Ordinary conversations retain a smaller prompt.
- Partner notes are attributed quotations from two-person Play conversations. They are contextual memories, never canon or permanent preferences. A current statement takes precedence.
- Offscreen meetings during existing world rounds can lead to a private invitation after independently expressed mutual attraction. A later encounter can record an answer. Neither event establishes an intimate act or a booked appointment. The initial invitation probability is 35% per eligible meeting, with a seven-day follow-up window. A still mutually interested pair has a 72% acceptance probability in the rule-based follow-up. These are provisional gameplay choices. There is no new background timer.

## 2026-12-02: Confidences sometimes leak

Owner asked for it (plan: `docs/CODEX_TERV_SZIVARGAS_2026-12-02.md`, implemented directly by Claude). This changes the 2026-11-12 rule "private events are never passed on" for one case: what Palor said in confidence one-to-one.

- Leakable: a closed one-to-one talk with Palor that is private because of an agreement (made in the talk or an active discretion agreement → `private_reason:'agreement'`) or because the summary marked it private (`'conversation'`), at least a day old. Never: intimate scenes, a man's own secret routine (`'hidden_routine'`), group talks, old events without `private_reason`, anything to Palor.
- Chance per meeting (`leakChance` in `app/world-social.mjs`): 4% base; +4% expressiveness ≥7; +3% agreeableness ≤3; +8% resentment toward Palor ≥3; −4% loyalty toward Palor ≥4; −3% for an explicit agreement; clamped to 0–20%. Deterministic draw per meeting, event and listener. At most one leak per world round, each man passes a given confidence on once, counted in `MAX_TOLD`. One step only: the listener never passes it on. No on/off switch; the constants are at the top of `world-social.mjs`.
- Both remember it (listener importance 4, teller 3). Their talk prompts say so; each decides by his nature whether to let it out, deny it or confess. The save-point summary gets an optional `revealed_leaks` key list; a confirmed key marks the leak revealed and the talk summary shows "Kiderült, hogy …". The player sees nothing before Palor knows. Élő világ lists every leak (owner view).
- Migration 055 (`world_leaks`, additive), in the export tables and the rewind guard. Rewind removes leaks after the save point and unreveals reveals after it; undo restores both. No new paid calls. Tests: `tests/world-leaks.test.mjs`. Backup of the changed files: `90_BACKUPS/before-leaks-2026-12-02`.

## 2026-12-02: Three-tier character wants

Owner asked for three-tier wants (idea from NarrativeEngine-P), the one piece the game did not yet have. New `app/wants.mjs`, migration 054 (`character_want_steps`), wired into the world engine, Play prompts, the agenda and rewind.

- Short term: what he is in the mood for right now (`MOST ÉPP ERRE VAN KEDVED`), drawn by rule from his five motive scales and the day part, seeded per character, day and day part. No model call, nothing stored.
- Medium term: a goal of a few weeks (`AMIN MOSTANÁBAN ÜGYKÖDSZ`). Named only inside calls that already happen: the world agent turn (`new_goal`, only when he has none) and the save-point summary (`inner.goal`, only when the talk revealed one). One goal at a time. It moves by seeded dice: one roll per world day part (none at night; a whole-day catch-up round rolls with daily odds), and at a Play save point one daily roll for each missed day without a world round (at most 7, never today). Diligence and autonomy speed it, low stability and a strong mood stall it. Done after 4 advances, given up after 3 setbacks; either way a rules event (`model='rules'`, `payload.want`) and his own memory (importance 3). It also becomes a conversation aim, after concerns and before the lifelong goal.
- Long term: the existing profile field `goals` (Tudatos célok). Not generated: profile facts are never invented; profile growth fills it from his words.

Rewind marks goal steps `rewound_at` and undo restores them; the table is in the rewind guard. No extra paid calls; the agent answer limit rose by 40 tokens for the new field. Tests: `tests/wants.test.mjs`.

## 2026-11-29: Gárdony first meeting and return in actual Play

Owner requested actual Play integration with divergent follow-ups, emphasizing an enjoyable non-explicit opening and flirting; the explicit phase continues through the existing Grok route. Added the authored “best spot on the beach” premise, playful challenge, teasing, personal admission, group-company option, explicit decline and choosing someone else. Directions use each character's profile rather than fixed NPC speeches, allow free input, and yield to active intimate scenes.

Branch markers are saved transactionally with their actual player lines in the existing venue ledger. Exact choices and normalized equivalents are recognized; arbitrary free text remains normal dialogue/memory rather than guessed branch facts. Callbacks are also recorded. A later goodbye does not erase the last meaningful choice. Existing stable partner IDs, witness intersection, active-line filtering, town/family scope, rewind and export/restore apply. An invitation is never recorded as completed travel or intimacy, and choosing someone else supplies no invented rival or jealousy. Phone receives no beach direction. No schema migration, cast/canon edit, extra provider call or routing change.

Validation: 56 focused checks passed, including seven new actual HTTP mock-provider tests for branching, non-explicit scene progression, next-day return, other-partner isolation, group witnesses, turn undo and phone separation; existing shore-to-reeds and rewind checks passed. This verifies integration and prompt evidence, not live-model literary quality.

## 2026-11-25: Continuity for intimate Play scenes

In-person Play keeps the arc in the conversation memo and restores it on turn undo. It tracks opening, building, peak, settling and closure, with a per-participant record of whose first-person line establishes a climax. The same mechanism covers one-to-one talks, guest scenes and eligible group turns. Palor's reactions come from the player's own line. Slowing holds progression, and the stop control closes the arc even when the reply provider is unavailable. A natural close returns a one-to-one talk to normal mode. Legacy scene beats remain the media contract.

The director gives each character's own approved preferences a focused place in the existing turn prompt. They shape how he initiates, responds, sets boundaries and winds down in the current context. Aftermath guidance also applies to the existing Palor suggestion path. The implementation uses the existing memo and model calls, with no new package or migration.

Design references for a distinct aftermath and state-dependent narrative: [RP](https://github.com/pnotisdev/rp), [Yarn Spinner saliency](https://docs.yarnspinner.dev/write-yarn-scripts/advanced-scripting/saliency), [Ink state](https://github.com/inkle/ink/blob/master/Documentation/RunningYourInk.md).

Follow-up: Play now selects a context-eligible direction for the current phase. It can follow a joke, hesitation, the place's practical constraints, late hours, a relevant memory already retrieved, or a character's supplied preference. A bounded list of recent direction IDs rotates the prompt through unused and least-recently offered directions, including breath, quiet, words and practical gestures during the aftermath. A new encounter prefers a different direction from the last recorded encounter with the same pair or group. The saved IDs record guidance offered to the model. They establish no story facts. Current player direction and established scene events take precedence. In company, a quieter participant can contribute where it fits, with explicit addressees retaining priority. Undo restores the preceding selection history. This adds no controls, choice checklist, dependency or model call.

Local design review: the shipped *Degrees of Lewdity* 0.5.13.5 HTML and changelog show contextual scene variants keyed to time, setting and prior encounters. Covel's `scene-stage` and `turn-policy` separate cast focus from the player's actions. AI Town's `convex/agent/conversation.ts` and Generative Agents' `retrieve.py` use relevant prior context, which Play already retrieves and can now use as a scene direction. *Lustful Desires*, *Good Girl Gone Bad* and *Secretary* were inspected as packaged games at the archive/passage structure level. The imports remain design references only.

Owner-approved synthetic Grok 4.7 trial: six one-to-one turns and four group turns, ten successful replies, $0.122010 by reported usage. The sample showed distinct profile-led responses and respected slowing and stopping. The pair advanced from opening to aftermath without a separate buildup. Grok correctly attributed the player's expressly narrated climax to Palor, but the old commit gate dropped it while the previous phase was still opening. The corrected commit accepts an explicit first-person player narration even when the model is behind, and keeps a grounded aftermath in the same reply. Local replay of the actual model response verified the fix. The group reached flirtation and then stopped, so group climax handling remains unverified with the live model.

Long scenes now keep speaker-bound position observations and exact, attributed excerpts in the turn memo. The last five six-turn packs seed later replies and, for well-covered long scenes, the closing memory prompt alongside its verbatim recent turns and earlier uncovered prefix. A new participant receives excerpts from turns he witnessed. Position observations are cleared at closure and scoped to the place. Full saved lines remain the source for event validation. The model marks buildup independently of the picture beat. The active scene guides varied positioning, participant focus and wording from the evidence and participant profiles. The default active-turn path fits continuity and choices into its main reply call, with the explicit rewrite/suggestion settings still available. The group route streams the first speaker and commits only the complete turn. A direct group stop closes state even when the provider throws. No new paid validation was run for this revision.

## 2026-11-24: Concordia patterns for Play and world observations

Living Universe keeps the actor, observation and Game Master responsibilities in its JavaScript engine. A busy NPC can propose one nearby time allowed by his schedule and existing bookings. The alternative is a pending proposal with its own stable ID. Play rechecks the slot when Palor explicitly accepts, records the answer with its timestamp, and restores a pending answer after rewind. Mentioning a meeting in dialogue can retrieve the relevant proposal for its recipient. It does not book it or show it to another NPC. One-to-one and group conversations can supply direct evidence of a kept date. Missing attendance evidence produces a neutral reminder, never an accusation.

Autonomous actors receive only their own acquaintances. The Game Master still resolves first meetings across the cast. Play's place observations exclude private and intimate events between other characters. The common dialogue instruction adapts Concordia's conversational prefab by deepening an unfinished topic and broadening to a related one once it has run its course. The shipped implementation uses the existing model call and no Python runtime. The comparison between one lean turn and the six calls from the stock prefab used scripted responses, so it measures workflow size only. Source: [Concordia conversational prefab](https://github.com/google-deepmind/concordia/blob/main/concordia/prefabs/entity/conversational.py). Integration cases are in `tests/concordia-play.test.mjs`.

## 2026-11-24: Activities A4 – Creator catalogue editor

Élő világ → Tevékenységek lists the catalogue and lets the Creator add or edit activities (label, fixed 15–180 minutes, day parts, minimum relationship level, place kinds/name keywords, workplace restriction and scene hint). Existing IDs stay read-only in the form. The shipped JSON remains the initial default; after the first save the local `application_settings` entry `play:activity-catalogue` is authoritative, included in the existing catalogue export/restore. Play reads the same saved catalogue for availability and prompt hints immediately. POST /api/play/activity-catalogue validates the complete list and checks a content version inside a transaction; invalid entries or a stale browser refuse the entire save without replacing current data. Creator reads/writes neither resume the game clock nor wake simulation. Hungarian field errors retain the form. No AI call. The World tabs scroll horizontally on small screens. Browser verification on an empty synthetic catalogue: editing and adding at 1366/375 px; corrected mobile tab overflow, confirmed none remains. Tests: activities 5/5, full suite 686/686 before the final ID type guard, focused checks rerun after it. No live restart or live catalogue edits.


## 2026-11-24: Owner decision D2 – activities without resources

NEXT_GEN 3.7: Palor can choose shared activities with a character as short scenes. No resources or counters (no energy, money or stats); the only cost is game time, which already moves with actions (D1 game clock). Plan: docs/TERV_TEVEKENYSEGEK_2026-11-24.md. Owner accepted E1 (the 12-item starter catalogue), E2 (the character may decline), E3 (fixed minutes per activity, 15–180) and E4 (an activity may be started from the place view; it opens the talk).

Step A1: `app/play/activities.json` (owner-editable catalogue) and `app/play/activities.mjs` (validation; a broken entry is skipped with a warning, never the whole list; matching by place kind or whole-word name parts of the place and up to three parents, day part, the character's level towards Palor, and his workplace for `work:true`). Whole-word matching keeps "tó" off "autója" and "park" off "parkoló". `GET /api/play/activities?character_id=` lists what fits only when he is here in person; otherwise an empty list with `reason:'not_here'`. Tests: tests/activities.test.mjs (3/3). Full suite 672/674 (the same two unrelated failures).

Step A2: `/api/play/talk` accepts `activity_id` (a new talk or an open one, so E4 works from the place view). It is checked before any model call: in person only, not by phone, not inside an intimate scene or a pace control, and only an activity that fits here and now (A1). Palor's line becomes "*<label>?*" (plus up to 400 characters of his own words). The character's prompt gets the activity, its minutes and hint, and decides by his nature, mood and their relationship (E2); on yes he writes a short condensed scene without Palor's thoughts or feelings and returns `"activity":"accepted"`. Only `accepted` moves the game clock by the activity's minutes (E3, reason `activity`); `declined` or anything unclear moves it by the ordinary 4 minutes. The output cap grows by 250 tokens for that turn; no new call kind. Consequences stay with the existing save-point summary (memories, level, experiences, thread exits), which reads the scene as part of the talk. The response carries `activity:{id,label,minutes,accepted}` for the screen (A3). Tests: tests/activities.test.mjs (4/4). Full suite 673/675 (same two unrelated failures).

Step A3: a "🎯 Csináljunk valamit" button in the talk's button row (in person, ordinary talk, not group or intimate) and on the person card in the place view (E4: it opens the talk first, then offers the activities). The dialog lists only what `/api/play/activities` returns, preselects the first, and takes optional words of Palor's own; nothing fitting → a short notice. After his answer a notice says whether he was in and how much time passed; an activity turn also returns `clock`, so the top bar shows the moved time at once. Browser check on a synthetic catalogue at 1366 px and 375 px (card → dialog → accepted scene, clock 04:02 → 04:51, no horizontal overflow); a first try found the dialog's select starting empty and sending nothing, fixed by the preselection.

## 2026-11-24: Story threads, step T6 – AI proposal button

Élő világ → Szálak → "AI-javaslat": the owner picks 2–4 characters with a Szellemprofil (never Palor), asks for an estimate (`POST /api/play/story-threads/propose/estimate`, world model prices, output cap 1800 tokens), then confirms; the proposal endpoint refuses without `confirm:true`. One world-model call under the daily cap, with their profiles (agent view, no secrets) and up to 8 recent events they took part in. The prompt forbids new facts and new named characters. Sources are checked: only those naming a participant (profile) or a listed event title are kept; a draft with none left is refused, nothing saved. The draft goes through the normal validation and is stored as `proposed` by `ai-planner` (D-T1): it runs only when the owner activates it, and can be edited first. No automatic retry. Tests: tests/story-threads-world.test.mjs (helper hook in tests/helpers/living-world.mjs). Browser check on a synthetic catalogue. Full suite 669/671 (the same two unrelated failures).

## 2026-11-24: Story threads, step T5 – world rounds

When the world engine runs, the game master's user message (not the cached system message) gets an "AKTÍV TÖRTÉNETSZÁLAK" block: running threads without a waiting step whose current stage belongs to someone acting this round and whose condition holds, with only the exits Palor does not decide. An event may carry `thread_step:{n,exit}`. It is applied only for an applied (non-serious) event – a serious event may still be refused – and only if the stage owner took part, the exit is listed, the stage is still current, and the thread has not stepped this round. Steps are `cause:'world'` with the event as source; D-T2 holds (a serious stage's exit and an ending wait for the owner); Palor's journal does not show world steps (D-T6). No extra model call; the GM input grows only while threads run. Tests: tests/story-threads-world.test.mjs. Full suite 668/670 (the same two unrelated failures).

## 2026-11-24: Story threads, step T4 – Palor's journal

`/api/play/journal` now also returns `threads`: only what Palor was there for (D-T6) – applied steps caused by a live Play conversation, each with the written exit label, its ending if he was there for it, and a link to that talk's journal event. Owner-only and world steps, waiting or refused steps, stage titles, briefs and unseen exits are never returned; a secret thread has no title (shown as "Egy történet (names)"); a rewound talk removes what Palor saw of it. The Play journal shows a "Történetszálak" block above the story (steps per thread, a "Csak ennek a szálnak az eseményei" filter) and a 🧵 tag on linked events. The Creator Szálak tab remains the full view. Tests extended in tests/story-threads.test.mjs (3/3); browser check on a synthetic catalogue; an i18n key clash (`play.threads` already existed) was found there and fixed as `play.storyThreads`.

## 2026-11-24: Story threads, step T3 – Play integration

A running thread's current stage enters only its owner's Play prompt ("EGY BENNED FOLYÓ TÖRTÉNET", a sketch to bring up in his own words), when its condition holds now; the condition is judged by the hidden-events evaluator with the same state (`hiddenEvents.holds`). The oldest running thread wins; a thread with a waiting step is not carried. Once a talk carries a stage it keeps it to the end (`story_thread_scenes`, migration 052, in export/restore). D-T5 applied: when a stage is carried, no hidden event opens for him in that talk. The narrator sees the carried stage too.

At the save point the existing summary call gets the carried stages with their written exits and may return `thread_exits:[{n,exit}]` only for an exit that clearly happened; no extra model call. Unknown numbers or exits, a second item for the same thread, or a thread that moved on are skipped. Steps are `cause:'play'` with the conversation as source; D-T2 holds (leaving a serious stage or ending waits for the owner). Group talks do not carry stages yet. Tests: tests/story-threads.test.mjs (3/3). Full suite 666/668; the two failures are the same pre-existing unrelated ones (untranslated `character-orders.mjs` message, stale conversation-language translation).

## 2026-11-24: Story threads, step T2 – Creator editor

New tab Élő világ → Szálak (`app/public/story-threads-ui.js`, served via the static allowlist). Lists threads with a stage track (✓ passed, ● current, ○ ahead, → ending), status badge and running count of the cap; runs them (activate, archive, step along a written exit, move to a stage / revive a faded one / reopen a resolved one, accept or refuse a waiting step, step log with cause and status). Draft and proposed threads are edited in a form: title, premise, participants (Palor never listed), secret flag; stages with owner, brief, serious flag, optional JSON condition with three template buttons (evening, weekend, level ≥ 2 with Palor); 1–4 exits per stage pointing to another stage or ending the thread, optionally marked as Palor's decision. Exit ids are generated slugs from the label. Typed values survive adding/removing stages and exits. Hungarian texts only (`st.*`). Browser check on a temporary synthetic catalogue (three male test characters, mock provider) at 1366 px and 375 px: create, save, activate, step, a waiting ending accepted, no horizontal overflow. No live data touched.

## 2026-11-24: Story threads (NEXT_GEN 3.4), step T1

Plan: docs/TERV_TORTENETSZALAK_2026-11-24.md. Owner accepted the proposed decisions:
- D-T1: a thread starts only by the owner; an AI draft stays `proposed` until he activates it.
- D-T2: an ordinary step applies at once; leaving a serious stage or ending the thread waits for the owner, unless the owner made the step.
- D-T3: at most 3 running threads. D-T4: 14 world days without a step → faded (computed, nothing written); the owner revives it.
- D-T5: if a thread stage and a hidden event could both open in the same day part, the thread comes first (applies from T3).
- D-T6: Palor's journal never shows a thread he has not witnessed or heard of (applies from T4).

T1 implemented: migration 051 (`story_threads`, `story_thread_stages`, `story_thread_steps`), `app/story-threads.mjs`. A stage is a storylet: condition (the hidden-events tree), a brief for one participant, 1–4 written exits (`to` another stage or `end`; `palor:true` exits the world round may not choose). Progress is an append-only step log; the current stage is computed from the latest live applied step, so rewind only marks steps and moves decisions made after the save point back to waiting; undo restores both. Stage definitions are editable only before activation and before any step. New condition leaf `stage` (+`slots_since_gte`) for hidden events. Creator routes under `/api/play/story-threads` do not count as player activity. Export/restore includes the three tables. Patterns from Concordia and SimpleQBN only; no new dependency, no model call. Palor cannot be a thread participant. Tests: tests/story-threads.test.mjs (2/2). Full suite 666/667; the one failure is an untranslated message in the unrelated, uncommitted `character-orders.mjs` change.

Next: T2 Creator editor, T3 Play integration.

## 2026-11-23: Scene-caption quality and existing figure annotations

Owner authorized iterative caption/retrieval improvements with USD 3. Final default
is Luna `scene-caption-v3`; a separate two-image Sol comparison was used only for
two difficult successful-but-uncertain Luna observations, with explicit per-result
model provenance and no automatic runtime fallback. Caption observations are
stored separately from human world-review documents so existing "who is who"
annotations and accepted fields are never replaced. Anonymous same-image spatial
annotations may accompany the image; names/character IDs remain local. Roles bind
only through existing reviewed annotations on identical source bytes, abstaining
on ambiguity and count changes. They remain machine observations, never canon.

Final measurements: 36/36 relevant top-one picks on the iterated 36-situation set;
659/659 code tests. A fresh penetration image and the oral sample had correctly
directed roles. Nineteen media have usable final captions; two uncertain Luna
observations remain historical and are not selected. Usage-based new spend
$0.096928 under $3 ($0.109678 including the earlier pilot), before cached discounts
and tax. Hash checks verified unchanged reviewed sources/documents/changes,
depictions and canon. No full-library backfill. Procedure, caveats, provenance and
private artifact location: docs/CAPTION_QUALITY_2026-11-23.md.

## 2026-11-23: GPT-6 Luna for still-image descriptions

Owner subsequently approved the frozen 10-image pilot upload with a $0.10 cap.
It completed 10/10 with no errors, no retries and a usage-based conservative
estimate of $0.01275 (cached-input discount not deducted; provider invoice not
independently checked). All ten short Hungarian descriptions were compared to
their source images: the main scenes/actions broadly match, with occasional
generic wording and unconfirmed standing posture in cropped views. This is a
small folder-selected sample, not a held-out quality benchmark or evidence for
explicit-activity content. No Sol side-by-side comparison was run. The ten
results were imported as unapproved world-review proposals after preview and
verified backup; description.hu and Luna provenance were read back for all ten.
Private frozen selection, estimate, trial and review are under local catalogue
reports/luna-caption-pilot-20261123. No full-library backfill was started.

The owner selected OpenAI `gpt-6-luna` after reviewing the lower estimated cost
for missing Hungarian image descriptions. The picture CLI now selects Luna before
plan creation and retains the existing world-v1 prompt/schema and review import,
so the media director can read `description.hu` without a catalogue migration.
Video analysis and identity callers keep their existing model. New reports and
imports preserve model/revision/method; historical Sol reports stay attributed to
Sol. Workshop measured-cost statistics use only the selected model's samples.

Offline request/estimate/import checks verify routing and provenance only. A
representative Luna quality/cost benchmark is pending; no claim of equivalent
quality is established. The configuration change itself authorizes no paid call,
private upload, backfill, automatic queue, canon write or background dispatch.
The separately approved pilot is recorded above. Before further live evaluation,
prepare the exact sample and obtain upload/cost
acknowledgement. Do not change a running plan's model or retry refusals/uncertain
paid outcomes. Standard token rates checked against OpenAI's Luna model page on
2026-11-23: $0.10 input / $0.50 output per million; the unchanged token allowance
estimates $0.005096 per image, excluding tax and without a provider billing cap.

## 2026-11-22: Merge pending profile proposals through Grok

Owner request: one character's pending profile proposals may be consolidated into
one new pending proposal. Only fields present in multiple eligible proposals go to
the configured Grok text API, one request per field; unique fields are copied locally.
The newest field content is authoritative. Grok is instructed to exclude an entire
older field proposal if any of it contradicts newer retained content, otherwise to
integrate its nonredundant details without inventing facts. Results remain proposals
for creator review; approved profiles and visual canon are unchanged.

Use the existing Grok connection and daily AI cost cap, without enabling world
simulation. Show the frozen model, affected fields, call count and estimated USD cost
before explicit text-upload/cost confirmation. Preserve manual-edit precedence,
creator visibility, input snapshots, method/model provenance and per-field source
decisions. Plans expire after ten minutes and cannot dispatch twice, resume or retry
automatically after uncertain outcomes. Validate current inputs before dispatch and
commit; atomically supersede originals only after the complete result is saved.
Desktop and private mobile creator routes retain their existing access checks.

## 2026-11-11: Owner-declared fictional AI collection origin

The owner explicitly states that the collection media were AI-generated from fictional
descriptions and authorizes applying that declaration to all existing and future media
inside the configured Living Universe media root. This supersedes the 2026-11-10 C2PA,
camera-marker and record-keyword origin gates. Legacy origin data is not authoritative.

`app/character-origin.mjs` checks active catalogue membership, actual containment and
ordinary file paths (no symlinks/junctions), without reading media bytes. It reports
`owner_declaration`, `fictional_ai_generated`, `independently_verified:false` and policy
version `2026-11-11.owner-declaration.1`. The old provenance cache is left intact as
history but is not consulted or written. Missing/restored/moved files are rechecked.
Reliable technical authentication will be designed separately later.

This origin policy is not reference approval or a blanket usage grant. Approved image
references retain their exact character assignment, reference ID, crop and source hash;
existing canon approval/integrity, adult-content/consent, real-person protection, provider
restrictions/refusals and upload/cost approvals remain separate. Historical approved videos
remain stored, but still-image generation receives image references only. No existing
profile, canon, media bytes or database origin rows are rewritten by this deployment.

## 2026-11-07: Video tagging samples one frame every 4 seconds

The owner chose video observation sampling at **1 frame every 4 seconds**
(sufficient for ~15–30 s clips and the same rule for longer ones). Tag those
stills with the same world-v1 / private-VLM path as pictures. Prefer including
the final frame when it is not already on the 4 s grid. Do not decode or upload
every frame. Video samples may support scene/action/participant proposals;
auto-canon from video remains abstain-by-default until a later explicit unlock
(motion blur and cuts are weaker identity evidence than stills). See
`docs/VISION_ENGINE.md`.

## 2026-11-07: Generation-plan drawings stay out of categorize queues

The owner does not want drawn pictures / illustrations that are mostly ideas and
future plans to be character-categorized. Media under
`20_SHARED_MEDIA/Unassigned/Generation plans, ideas` remain `planning_only`:
excluded from Needs sorting (desktop + mobile), vision trial tagging by default,
sorting suggestions, and auto-canon. They stay visible in the library and as
`generation_plan` in world-review. Other drawings should be moved into that
folder to inherit the same rule. See `app/media-purpose.mjs`,
`docs/VISION_ENGINE.md`.

## 2026-11-06: Vision engine = OpenAI gpt-6.1-sol (tag + identity)

For reliable machine tagging, sorting assistance and gated auto-canon, use
**OpenAI `gpt-6.1-sol`** via the Responses API (`OPENAI_API_KEY` in the app
process only). Tagging reuses the existing **world-v1** prompt/schema
(`app/world-v1-contract.json`, high detail, medium reasoning)—the same contract
already partially run against this library. Identity uses a second Sol pass
(`identity-v1`) that compares person regions to **approved** face/body reference
crops only. Grok/xAI remains available for chat/MCP/generation, not as the
catalogue tagger. Cost is accepted as secondary to reliability; operators must
`--estimate` and ack upload/cost before paid trials. Auto-canon writes stay
gated (`writer_enabled` + locked numeric gates + human face/body bootstrap).
See `docs/VISION_ENGINE.md`, `app/vision-engine.mjs`, `app/vision-identity.mjs`,
`app/auto-canon-gates.mjs`, `app/run-vision-tag.mjs`.

## 2026-11-06: Full machine auto-canon (policy lock)

The owner authorized **full automatic visual-canon promotion** by a machine
under explicit gates. This overrides earlier “human-only canon” and
“no automatic canon approval” defaults for the scoped workflow in
`docs/AUTO_CANON.md`. Sorting completion, ordinary depiction links, structured
tags, ratings, imports, generation registration, cover crops, and story events
remain separate and still do not imply canon by themselves.

**Multi-character rule:** a whole shared frame is never one character’s canon.
Detect person regions; match each region to an existing character or mark
unknown; auto-canon only from a character-bound crop with an explicit face
and/or body role. Crowded, overlapping, lookalike, unknown, gender-unknown, or
unclean crops must abstain into a human queue. Do not invent characters from
background people. Owner character policy (no female / no gender inference /
no automatic supporting characters) still applies.

**Abstain before numbers exist:** hard qualitative abstain rules in
`docs/AUTO_CANON.md` are in force immediately. Numeric similarity or confidence
gates stay **unset** until a held-out benchmark and an explicit owner lock-in of
those numbers. Do not invent identity percentages. Face and body are evaluated
separately; face-only evidence cannot auto-approve a body reference.

**Not enabled yet:** this decision authorizes the policy and future
implementation shape only. No model install, provider connection, paid call,
upload of the collection, automatic assignment, or live canon-writing job is
turned on by this document alone. Machine-written revisions must be immutable,
attributed (`machine` + method/model/version), rate-limited, audited, and
reversible through a new revision or the existing undo path. See
`docs/AUTO_CANON.md`.

## 2026-10-29: Original-image delivery to connected assistants

The user requested actual image bytes instead of thumbnails. Shared read tools now return unchanged original bytes with format, dimensions and hash; canon-bound reads still verify the immutable fingerprint. Preserve the 20 MiB/40 MP source limits. The documented 10 MiB Secure MCP Tunnel envelope requires 6 MiB inline plus hash-bound read chunks for larger images. Private Tailscale image downloads serve originals; no public file endpoint, new credentials, canon/profile changes or paid calls. Reuse image content in the versioned widget without duplicating base64 in metadata. Do not imply native generator handoff from MCP transport success. See docs/ORIGINAL_IMAGES.md.

## 2026-10-28: Immediately reveal generated character media

Successful registration already links the output to all manifest characters.
After an actively watched generation succeeds, open the existing character media
tab, clear display filters and show generated outputs newest-first. Use identical
ordering for the viewer queue. Reopening past history does not redirect on its
own; completed runs provide an explicit gallery button. Keep appearance reviews,
sorting completion and canon independent. Paused Sogni workflows receive a
specific review-required error instead of suggesting that an image was saved.

## 2026-10-28: Explicit Krea identity LoRA preset

The user selected Krea 2 Identity Edit v1.2 with Mystic X at 1 and Realism Engine
v3 at 0.8. Verified the live Sogni catalogue IDs `krea2-mystic-x` and
`krea2-realism-engine` and compatibility with `krea2_identity_edit_v1_2`; the
hosted edit selector is `krea-identity-edit`. Preserve order and exact numeric
strengths in protected local configuration, immutable manifests and outbound
`loras`/`loraStrengths`. Display the preset before approval. Configuration changes
invalidate prior pending/approved plans for execution, never alter their history.
Invalid or incompatible LoRA settings disable the provider rather than dropping
adapters. API-key setup preserves compatible saved LoRAs. No reference upload,
generation, canon change or content-filter change is part of this configuration.

## 2026-10-28: Desktop Sogni character workshop

Add a Generálás Sognival dossier tab with explicit approved-reference selection,
scene/format input, exact-plan preview, separate human approval and execution,
status/history and opening registered results in the existing media reviewer.
Reuse the existing generation service, immutable manifests, canon/hash checks and
recoverable registration. Desktop writes require the existing exact loopback
origin plus a dedicated server-held CSRF token; no provider keys enter the page.
The new routes are character-scoped, Sogni-only and absent from mobile/MCP/gateway
route allowlists. Local approval is attributed as local-creator. Preparation
never sends externally; uncertain runs never automatically resubmit. No schema
change, canonical promotion or production generation is part of this UI work.

## 2026-10-28: Sogni reference-edit provider

Add Sogni to the existing generation tools and catalogue registration, with
model-specific reference limits and one explicit durable `edit_image` workflow.
Keep exact canon/hash and private upload/cost approval unchanged. Preserve the
upstream workflow ID immediately, never automatically restart uncertain work,
and retrieve bounded outputs through the public-only DNS-pinned downloader.
Signed PUTs pin public DNS and never forward account credentials to storage.
Windows setup stores a DPAPI-encrypted key beside the existing local database,
outside OneDrive, and preserves other provider configuration. Setup sends no
private media and starts no paid run. Live access/fidelity require a separate
authorized test. See docs/IMAGE_GENERATION.md.

## 2026-10-28: Reference-conditioned image API runs

Extend the existing authenticated service, tunnel and Grok OAuth dispatcher instead
of creating another catalogue. Keep provider keys and recovery artifacts local,
outside OneDrive/Git. Exact current canon revisions and original fingerprints bind
each character slot; preparation sends nothing externally. Private human approval
of the exact prompt/references and separate API cost is required even in trusted
text mode. Generation output remains unreviewed media. Existing explicit canon
approval is unchanged. Preserve immutable manifests, receipts and recoverable
withdrawal; never automatically resubmit an uncertain paid request. Native host
image generation/attachment handoff remains unverified. Mock provider tests do not
prove paid provider access or identity fidelity. See docs/IMAGE_GENERATION.md.

## 2026-10-27: Shared character event archive

Events are durable shared catalogue records, linked to dossiers through participants,
not copied into biographies or duplicated per character. Preserve chronology
uncertainty, provenance, consequences, roles, knowledge, timeline and all revisions.
Source identities survive corrections and prevent repeated imports. Draft saving
never approves story or visual canon. Explicit local creator decisions use an
expected version and record a reason; edits of approved events require reapproval.
No Gyula/Sanyi or Márk/Nicolas merge or Fantasy Den transcript import is executed.

Use the existing Node/SQLite, desktop dossier, export and MCP conventions. Verify
an online backup before the first event migration, keep runtime state outside
OneDrive, and validate imported snapshots transactionally. AI read tools default
to approved public knowledge, with explicit participant knowledge projections;
private/draft retrieval additionally requires existing local admin permission.
No new remote writes, approval bypass, credentials or mobile routes are enabled.
See docs/STORY_EVENTS.md for limits and recovery instructions.

## Opt-in trusted MCP text writes

The user no longer wants repeated database-write approval. An operator-owned local
`approval_mode: trusted` permits future authenticated text/profile and directed
relationship proposals to be applied without a separate review-page decision.
Default/omitted mode remains `review`; the mode is not a model-supplied argument.
Snapshot the mode in each immutable proposal so old pending review requests and
rejected requests cannot be silently unlocked. Keep all existing field limits,
stale-record checks, atomic receipts, protected administrator notes and canonical
history. Audit trusted configuration separately from actual human approval. A
request to discuss information does not by itself request saving. No new public
endpoint, SQL access, media operation, deletion or automatic canon approval is
authorized. The user can restore review mode by local configuration, without any
database recovery or rollback of newer edits.

## Recoverable bulk removal in Needs sorting

The user requested a top-toolbar removal action for selected inbox items. Snapshot
only the current page's selected IDs, then show filenames, count and an explicit
choice between catalogue-only removal and moving originals to application trash.
Reuse the existing per-item remove endpoint and its reference protections; never
permanently erase, expand to other pages or transfer metadata between files. Run
sequentially, report failures and warnings by filename, and stop between items if
the user cancels or closes the dialog. Removed items retain their existing IDs,
associations and history and use the existing restore flow.

## Private mobile text editor

The user subsequently authorized a small mobile image-sorting prototype on this same private listener. It adds ID-bound bounded previews and logical per-image assignments, tags, existing locations and explicit completion, using the existing catalogue helpers. Saves compare a content version atomically, retain browser drafts on failure, and allow safe identical retries. No physical file operations, canon changes, new public exposure, or database migration are introduced. See docs/MOBILE_ACCESS.md.

After external OneDrive moves/deletions, the phone can explicitly invoke the existing metadata scanner through a narrow authenticated/CSRF-protected route without supplying paths. Missing/unavailable scan observations are excluded from mobile image lists by default, with a reversible visibility checkbox. Records, IDs and sorting decisions remain intact; possible moved-file candidates still need desktop confirmation. Scanning does not force OneDrive synchronization, download image contents or infer identity from folder names.

The user then approved phone batch confirmation for unique filename + size + modification-time matches. A short-lived preview token fixes the exact one-to-one batch; ambiguous/competing matches remain separate. Shared relink validation preserves current canonical fingerprints, rejects symlinks and reappearing old paths, and revalidates files/catalogue before one atomic transaction. A verified online SQLite backup precedes commit, with local mutations blocked while preparing. Retries do not duplicate journal entries. This changes stored locations only; it neither moves originals nor changes identities, associations or completion. See docs/MOBILE_ACCESS.md.

The user also authorized mobile creation of characters and location tags. Character creation is name-only, uses the existing UUID identity and empty defaults, checks normalized name collisions, and preserves later edits on retries. Location labels reuse the existing location/setting-tag operation without filesystem creation. Both are narrow authenticated/CSRF-protected writes; sorting drafts survive inline creation, and new selections are assigned to an image only when its sorting form is saved. Canon and existing primary-name/folder management are unaffected.

The user subsequently requested a OneDrive directory alongside mobile character creation. Use the existing folder manager's Windows-name, boundary, symlink and ownership checks; create or reuse a same-named ordinary directory without touching its contents. Record the new character and folder-owner link atomically after successful directory validation. On database failure, remove only the operation's own empty new directory; leave existing folders/files alone. Retained creation UUIDs make retries safe. No existing-character folder backfill or media reassignment is implied, and location tags remain logical labels.

Approved scope: Tailscale Serve HTTPS to a separate loopback listener in the same Node process and SQLite connection; the full desktop listener stays private to localhost. Exact configured Tailscale login and HTTPS origin, bounded JSON, CSRF tokens, cross-site rejection and an explicit route allowlist guard remote reads/writes. Only profile text and directed relationships are editable; names, canonical approvals, media operations, exports and restores remain desktop-only. Configuration and the active database stay outside OneDrive. No Funnel or paid service is enabled. The user separately approved replacing the default allow-all tailnet grant with their account accessing this laptop on TCP 443, leaving existing unrelated policy settings intact.

Mobile browser drafts preserve original values and unsaved text; atomic compare-before-write catches stale edits and requires explicit conflict resolution. Updated desktop profile/relationship requests also provide expected values. No schema migration or duplicate database is introduced. Browser storage is recoverable draft storage with normal eviction/clearing limits, not an authoritative offline database. Setup requires an existing catalogue and never restores or replaces it. See docs/MOBILE_ACCESS.md for enablement, limitations and rollback.

## Finish sorting explicitly; select exact locations inline

The user expects sorting to finish when saving the current item. Replace the hidden prerequisite of ticking completion with explicit Finish sorting actions (including Ctrl+Enter). These declare completion even with multiple characters; Save for later explicitly retains/reopens review, and Previous/Next preserve current status. Assignment by itself still never implies completion. The named examples were distinct root copies of byte-identical files already completed in character folders; repair only the two user-identified root IDs after exporting a backup. Do not merge/delete duplicates or infer that all copies share annotations.

Keep structured labels open and allow vocabulary creation within the sorting form, preserving selected characters, notes, and checked labels. The location dropdown records a stable named place or an existing setting tag/location folder; old generic references remain valid. A selected location adds its descriptive structured tag and leaves character sorting. Classification is logical; moving an original into a chosen folder is a separate preview/confirmation using existing verified relocation and journals. Locations and their media links are additive, portable records, and character-folder renames update linked nested location paths. No location/scene label changes canonical physical identity. The pending broad character-folder synchronization remains unapplied.

## Use sampled video frames as presentation covers

Sampled frames open as larger paused previews, and the current playback frame can also be selected. The existing crop editor chooses an explicitly assigned character and saves a bounded JPEG crop as a separate derived cover snapshot. Record the stable source video ID, timestamp, source crop and size/mtime; refuse stale-source captures. These small derived pictures are stored in an additive table in the local database and travel with exports. They are not new media records, do not change sorting completion or depiction links, and never approve canon. The source video stays untouched. A cached cover endpoint displays saved frames even when the source video is offline. Returning to an image crop clears the obsolete current-frame cache. No AI provider, uploaded image, paid API, model, or transcoder is involved. Pending folder synchronization remains unapproved and is not executed by this feature.

## Synchronize physical character folder names

The user explicitly authorized existing character folders to follow current database names and future primary-name edits to rename established folders. Alias edits do not rename folders, and move choices list only current depicted-character names. Name changes run preflight checks before touching files; unknown ownership, invalid Windows names, duplicate character destinations, symlinks/path escapes, stale previews, and filename/catalogue collisions are refused. Existing mismatches use a separate preview/confirmation action with a short-lived snapshot token. Do not run catch-up automatically on startup: automatic approval review rejected that unattended batch design.

Ownership is anchored in persisted folder assignments or a unique exact current-name/alias/retained-label match with existing character depictions. Mixed/unmapped source folders are not guessed from visual appearance. Unoccupied targets use a directory rename; case-only changes use a journalled intermediate folder. Existing targets merge only disjoint files using exclusive copying and byte verification. Catalogue paths, removed-item restore paths, pending scan paths, and owner mappings are updated while stable IDs, canon revisions, cover crops, reviews, notes, completion and structured labels remain unchanged. File move history is appended, never rewritten. A local database export precedes file changes, and the additive folder-change journal records the manifest, failures, and any required review. Application mutations are blocked during synchronization. No originals have been moved during development; existing live mismatches require the reviewed batch to be approved/applied.

## Separate location references from character sorting

The user requested a dedicated location-reference classification. An additive `media_roles` table records explicit location choices independently of character depictions, tags, and completion. Needs sorting, its count, and its sequential queue exclude locations. A separate sidebar collection and bulk/per-item controls make the distinction visible and reversible. Locations can still depict characters; no existing associations or appearance history are removed. Free-text/group names alone never infer the role. The table is included in backups; migration 007 can be reversed by its down script after backing up and reverting the corresponding code.

## Preserve pre-upgrade sorting progress

The user explicitly requested that previously sorted media remain sorted. The earlier rollout failed to carry that status into the new completion table. A recovery manifest now lists the specific 1,139 previously assigned active media IDs from the verified pre-upgrade snapshot. Desktop bootstrap carries those IDs forward once, only when the media remains visible and assigned to an active character and has no explicit completion/review flag. Existing Needs review choices win. New media IDs and future assignments never inherit completion automatically. The live repair uses the existing logical bulk action after a full export; it does not change canon, notes, reviews, depictions, or originals. Backup copies are separate recovery assets, not additional catalogue records.

## Phases 4 and 5: structured scene labels and assisted review

Keep original comma-separated tag text untouched and add a separate grouped vocabulary with stable IDs. Group/label names may be Hungarian or English and can be edited without breaking media links. Bulk addition preserves existing structured labels; removal is explicit. Single-media saves can replace that item's selected structured labels atomically alongside assignments and notes. Legacy migration previews a normalized exact-token match and only adds labels. A reference-role tag is not canonical approval, and character presence stays in the existing depiction links.

The user requested Phase 5 but has not selected a model/provider. Deliver the provider-independent review boundary with an explicitly non-AI local approved-reference hash baseline. Only current canon references with matching approved bytes and current fingerprint metadata are sources. Persist immutable evidence and append-only user feedback; accept adds a depiction without changing other links, completion, fidelity reviews, or canon. Face/body identity scores are unknown, with separate optional human judgments. Rejected identical evidence stays rejected; changed references/files block stale acceptance. Do not claim this trains a model or recognizes characters reliably across scenes. Actual AI integration remains a model/provider decision; compare options in `docs/ASSISTED_SORTING.md` without installing, connecting, uploading, or charging anything.

## Phase 3: optional, local duplicate review

Use streamed SHA-256 for exact bytes in images and videos. Cache by stable media ID and live size/mtime/ctime, independently of the metadata scanner. Browser-local 64-bit horizontal difference hashes provide inexpensive whole-image similarity suggestions for supported pictures; version the canvas recipe separately. Compare near neighbours with a BK tree and cap candidate output at 2,000 pairs. Identical bytes appear as exact groups rather than repeated visual pairs. Similarity never certifies facial identity, body proportions, or canonical fidelity. Small crops may match, but substantial crops, pose changes, and independently generated versions are not reliably detected; dedicated crop-resistant descriptors remain future work.

Analysis starts only on explicit request, in batches of 25, with optional folder scope, progress, and stop/resume through cached work. On Windows, inspect Offline/RecallOnOpen/RecallOnDataAccess attributes in a batched PowerShell metadata call. Skip cloud-backed or unverified files by default; a separate checkbox authorizes reads that may download originals. Comparison previews also load only on explicit selection. No external services, new packages, file changes, automatic record consolidation, or canonical changes. The additive `media_fingerprints` table is included in exports and has a rollback migration. Cache metadata avoids unnecessary content reads but is not tamper-proof integrity certification; reference integrity checks remain separate.

## Phase 2: folder confirmation and conservative reconciliation

Folder assignment is now gated by a short-lived preview snapshot. It includes sample media, existing assignments, explicit completion, target identity, and missing/unavailable observations. Confirmation revalidates the snapshot and adds links atomically. Proposed characters are created only on confirmation. Legacy direct folder-assignment routes are blocked.

Scans compare metadata only and preserve every existing media record. Missing paths in unreadable folders are classified unavailable rather than absent. Candidate relocation requires matching media kind, size, and modification timestamp against a missing record; no uncertain relocation is applied automatically. Unfamiliar candidate paths are staged for manual relink or import-as-new. Relinking retains the old ID, reviews, canon, and tags; current approved-reference fingerprints must match. Additive scan-state/candidate tables and the last report are included in exports. No whole-library hashing, perceptual similarity, provider integration, or Phase 3 functionality is introduced.

## Phase 1: fast manual categorization

Retain Node/SQLite and the existing free-text tags. Bulk assignment inserts missing character links; bulk tag operations update only tag text. Validate each complete request before committing all changes in one transaction. No bulk file, naming, review, or canon side effects.

Use page-scoped selection with an explicit counter and automatic clearing on page/filter changes. Viewer navigation snapshots the filtered ID sequence to avoid skipping files when completion removes them from Needs sorting. Categorization completion is an explicit, reversible user state in an additive table; existing records start needing review. It is separate from image fidelity decisions and canonical approval. Migration up/down scripts and export compatibility preserve the original schema and metadata.

## 2026-10-24: Collection usability improvements

Separate Pictures and Videos, opening Pictures first. Use browser-decoded, visible-only video seek previews at five-second intervals and a sampled-frame strip; unsupported codecs must be disclosed, with no automatic paid or downloaded transcoder. Editable filenames preserve media IDs and extensions. Deletion is recoverable: catalogue tombstones or physical moves to application trash, with a restore UI and explicit protection of current canonical references.

Profile fields save independently on blur. Cover rectangles are presentation metadata, not canonical appearance changes. The primary relationship prompt is towards Palor, a fictional 32-year-old character and the playable protagonist whom whoever uses the program plays as. The player is not Palor. Tibor is the admin and app owner, not a character, and is unrelated to Palor. Movement choices in the UI are limited to depicted characters. Hungarian name suggestions are local creative proposals, accepted individually, retaining the previous label as an alias. Preserve known names, including Pákozdi Péter.

Tibor the admin and Palor the fictional character are separate, unrelated identities and must not be merged, aliased, or treated as one person. A past folder named Tibor must not be treated as the admin's in-world identity; the app no longer offers or performs that identity merge. Keep character IDs and approved histories distinct; do not automatically promote one character's canon into another. Palor's deceased in-world father, also named Tibor, is a separate fictional character and is not the admin. Unknown truckers can remain tagged scene extras rather than fabricated recurring identities.

## 2026-10-24: Explicit physical media organization

The user authorized moving original media into OneDrive character folders. Provide a per-item Save & move original action with destination preview, no-overwrite copying, byte verification, stable media IDs, and a persistent move journal. Existing assignment-only controls retain their meaning, particularly for shared-character media. OneDrive synchronization remains handled by OneDrive. No original files are moved as part of implementation/testing; tests use temporary fixtures.

Save/load must eventually capture the complete living-world state, not just the character catalogue, with named saves and continuity for Palor. Current exports remain catalogue-only until simulation exists. Physical media layout is external to save snapshots; loading an earlier catalogue does not physically undo moves.

## 2026-10-24: Core requirements

Persistent visual identity has equal architectural standing with narrative identity and memory. First deliver a useful character/reference/review library before expanding into world simulation. Advanced generation is deferred until a provider passes a representative character benchmark.

## 2026-10-24: Canon ownership

The user's explicit approval establishes canon. Output approval, canonical promotion, and appearance revision are separate actions. Every generation pins the exact appearance revision and reference selection used. Existing media remains unclassified until reviewed.

## 2026-10-24: Proposed implementation foundation

The initial Python/SQLite candidate was revised during implementation: use the available Node.js 24 runtime with its built-in SQLite, a local HTTP service, and buildless HTML/CSS/JavaScript. This avoids extra installation while retaining relational data and a responsive browser interface. The server binds only to 127.0.0.1. The live SQLite database is outside OneDrive.

## 2026-10-24: Confirmed first prototype scope

The user has approximately 50 characters, mixed and character-specific folders, and shared-character media. Folder-based character creation and assignments require explicit selection. Profiles include editable biography, personality, aliases, appearance drafts, directed relationships, and private administrator notes. Tibor is the administrator and app owner, not a character. Palor is a fictional, 32-year-old character, unrelated to the administrator, and the playable protagonist whom whoever uses the program plays as. The player is not Palor, and Palor is not the administrator. Palor's deceased in-world father, also named Tibor, is a separate fictional character and is not the admin. Clothing and scene details do not replace underlying appearance.

The first working build prioritizes media organization and profiles; Living World remains a clearly labeled future section. Access is initially laptop-only. Face recognition, name generation, crop tools, and external AI integration are deferred. Export/restore provides a portable catalogue snapshot. Scanning reads metadata only; approved references are fingerprinted at explicit approval, with on-demand integrity verification. Collection-wide content hashing is deferred to avoid reading the entire OneDrive collection on first scan.

Store original media as files, not database blobs. Reference assets using stable IDs and content hashes with replaceable storage locations. A path is a locator, not an identity. Original files remain in place during initial cataloguing.

Keep the live database and runtime outside OneDrive, with a configurable local application-data directory. Use database-consistent snapshots and a media manifest for backups into OneDrive; ordinary file synchronization is not a database backup strategy. Restore verification is required before relying on a backup.

Use versioned, provider-neutral exports for valuable user data. Keep provider request payloads and training artifacts as linked records. LoRA weights and embeddings are compatible only with their recorded model families and encoders; provider independence does not imply portable model weights.

## 2026-10-24: Repository boundary

Initialize Git for source and project documentation only. Default-deny tracking of the existing private media collection. No remote, upload, automatic import, or paid service has been configured.

## Compact desktop sorting with token pickers

The user requested a drawing-based sorting-dialog update: independent vertical character/location lists, quick-search bubbles, Palor always last among character bubbles, a standalone Save beside Save & move, no shortcut-help paragraph, and a discreet scan state under the file controls. Unique unselected matches are selected after a short typing pause; empty searches never select anything and removable bubbles preserve stable IDs. Save explicitly completes categorization and stays in the current viewer; existing Finish/Next, duplicate-return, creation, notes, tags and physical-move confirmations keep their behavior.

Multiple location bubbles are explicit assignments, not inferred from tags. Additive migration 015 stores secondary links in media_location_links while preserving the original media_locations primary row. Exports include secondary links; imports clear/restore them in foreign-key order. Existing single-location clients keep secondary links when retaining the same primary and replace the location set when explicitly changing it. The primary location remains the physical destination for location Save & move. No original files or canon are modified by the new pickers. Export a backup before rollback; 015 down drops secondary links only and preserves primary locations.

## Unified location profiles and label renaming

The user requested a Helyszínek editor on desktop and mobile. It synchronizes an explicitly saved location name with its linked structured label while preserving IDs and all primary/secondary media associations. Optional English search name, free-text type, description and a cycle-checked parent location are stored in additive migration 016; unknowns stay empty. Existing standalone setting tags are editable without changing their tag IDs and receive a location row only on an actual edit. Conflicting names/shared labels are refused rather than merged. Optimistic versions, explicit Save and browser drafts protect concurrent edits. Existing folders, originals, canon and narrative data are untouched. See docs/LOCATION_EDITOR.md for operation, export and rollback.

## Recoverable cleanup of missing catalogue paths

The user requested bulk removal in Scan report / missing files. The Missing paths view has page-scoped checkboxes, select/clear controls and an explicit preview/confirm action. Current category counts exclude records already in Removed items. Selected records must still be marked missing, absent within a currently readable ordinary resource/parent directory, unrelated to pending move candidates, and outside current approved canon. Unknown/unavailable parents, symlinks and reappearing files are retained. Missing paths are not treated as proof of permanent OneDrive deletion.

Confirmation creates a verified online SQLite backup, revalidates each item, and reuses the normal catalogue-only removal helper. Records go to media_hidden with physical=0, keeping IDs, associations, reviews, tags and history recoverable through the existing Removed items / Restore action. No filesystem deletion, record erasure, or mobile destructive endpoint is added. Failures/changed records are reported individually; replaying the same preview token returns the original result. No real records are removed merely by opening the report or deploying the feature.

## 2026-10-28: Shared native and resumable image uploads

Extend the existing verified import service with immutable multiple-character targets, ChatGPT native fileParams and bounded resumable MCP chunks. All transports retain current authentication and trusted saving policy. Record working reference candidates separately; no automatic canon, profile changes, overwrites or new public routes. Validate actual image bytes and associations before reporting success. Store temporary chunks and thumbnails outside OneDrive. See docs/MEDIA_UPLOADS.md.

## 2026-10-29: Shared ghost-profile template and explicit field review

Implement a versioned, extensible common template independently of character records. Unknowns remain empty/null. Preserve legacy texts, directed relationships and visual canon. Store typed values, source, interpretation, fact/impression/hypothesis and creator/public visibility. Proposal generation never approves data, even with trusted MCP writes. Explicit local field selection creates an attributed revision with immutable prior snapshots. Use existing exported settings storage without a new database migration. See docs/GHOST_PROFILE.md for scope, tests and subsequent simulation phases.

## 2026-10-29: Selected high-quality reference delivery with explicit originals

The user clarified that usable generator references and speed matter more than transferring every original. List responses remain metadata-only. Explicit selected image reads default to a 2048 px / 3 MiB high-quality reference; fitting JPEG/PNG originals pass through unchanged. Exact full files remain an image_quality:original option with hash-bound chunks above the inline budget. Approved source hashes are verified before derivation, derived and source hashes are distinct, originals/canon/auth remain unchanged. Native client-to-generator file handoff is not inferred from MCP visual access. See docs/ORIGINAL_IMAGES.md.

## 2026-10-29: Minimize retained reference-selection data

At the user's explicit request, reference removal now scrubs removed image membership from historical canon reference lists, clears affected free-text explanations, strips related MCP reference-proposal payload/receipt copies and invalidates pending approval. Local matching evidence using removed references is deleted. Revision IDs and approved appearance remain; completed generation manifests retain actual execution inputs. New reference-only revisions store a minimal reason rather than model-authored source narratives. This is a deliberate exception to immutable reference membership, applied only when the user saves the character's approved selection; no startup-wide rewrite is performed. Existing backups remain independently restorable and may contain old information.

## 2026-10-29: One-off cleanup of existing reference history

The user explicitly requested applying reference retention to all existing profiles. The local maintenance script app/clean-reference-history.mjs makes a verified SQLite backup and cleans a single transaction. It preserves complete current canon rows (including current reasons), appearance data, characters, media, relationships and generation manifests by hash. It removes obsolete reference memberships and reference-only historical commentary; appearance-changing rationale remains unless attached to removed reference data. The initial broader variant that would clear all reasons was rejected by automatic approval review and was not executed. The narrowed operation completed on 54 profiles: 64 historical reference lists cleaned, 141 obsolete explanations cleared and one completed historical reference proposal explanation cleared. Private backup/report remain outside Git. No startup-wide rewrite or public maintenance endpoint is enabled.

## 2026-10-29: Ghost import compatibility and private creator review

Accept type as a transport alias of kind, reject contradictory aliases, normalize unknown text null to empty, and report validation errors per named field. Never infer provenance or approval. Ghost proposals return the existing private-origin /ghost-profile/<character_id> review URL. Reuse creator login, Origin and CSRF protection for file intake and explicit field review; record the authenticated actor. No model-call approval or newly public creator endpoint is introduced. Native embedded Grok UI is unverified.

## 2026-10-29: Question-by-question ghost-profile review

Use a native modal dialog with one proposed field at a time, editable answers, accept/skip/back, resumable tab-local drafts and a final explicit summary save. Interim choices never write the approved profile. Optional intimate-anatomy prompts append only user-entered details to the existing anatomy field; unknown measurements remain unknown. Existing profile/canon boundaries and version checks remain unchanged.

## 2026-10-29: Template character and integrated regular profiles (user correction)

Supersede the per-character Ghost profile tab. Present one non-playable template character with stable system:ghost-profile identity in the creator collection. Keep it outside playable/story participants and media assignment. Its versioned fields define all regular character profiles. Place downloads, JSON intake, review and accepted structured values directly on desktop/mobile regular profiles. Preserve existing accepted structured values and legacy prose without migration or automatic overwrites. Adding a field creates an empty input for all existing/new characters; no field content is inferred. Provide a label/group/type editor on the template character.

## 2026-10-29: Legacy-first layout and full narrative profile proposals

At user request keep the original profile and relationships above the template-derived profile section on desktop and mobile. Full-generation exports explicitly request narrative background, personality, sexuality, speech and appearance in addition to internal traits/scales. Include current legacy/approved context and directed relationships without private administrator notes. Prioritize these narrative sections in the review wizard; optional follow-up answers append to their approved profile texts only at final user approval. New fictional details must remain labelled hypotheses with truthful provenance.

## 2026-10-29: Separate optional sexual-preference fields

At explicit user request add four neutral, optional text fields for preferences concerning penis, anal area, tongue and hand use. Shared schema propagation leaves existing values, canon and knowledge boundaries unchanged. Include the fields in generation-package metadata and field-review questions. Live rollout uses an explicit template revision and verified backup; no preferences are inferred or automatically populated.

## 2026-10-30: Derived profile overview for every template area

Render a creator-side overview above the existing profile and detailed shared fields. Cover every template group, custom groups and directed relationships; summarize only accepted structured values or explicitly labelled legacy source text. Preserve hypothesis/impression/private distinctions and show unknown areas without inference. Pending proposals and admin notes are excluded. Recompute after explicit approval; no external generation cost or canonical data mutation.

## 2026-10-30: Shared anatomy and body-hair generation guidance

At explicit user request attach editable guidance to the shared anatomy and appearance_detail text fields; retain stable field IDs and all accepted values. Full profile-generation packages include the A–D anatomy/body-hair checklist and the current template guidance. Guidance distinguishes explicitly supplied information from creative adult-fiction proposals; it does not infer intimate measurements from build, ancestry or unseen photographs, and does not assert every depicted person is fictional. New proposed details remain hypothesis/creator. Keep the existing JSON values format and separate approval. No automatic profile population or reference/canon changes.


## 2026-10-30: Explicit import-capacity recovery

Provide bounded import listing and idempotent cancellation on the shared authenticated
MCP service and private editor. Cancellation ends the session, releases reservation,
and removes only temporary chunks; committed media, links and receipts survive.
Reuse the existing exported event journal as a persistent tombstone, without a
schema migration. Preserve trusted/review authorization, serialize against active
byte processing and surface retryable cleanup failures. Never infer that an old
session should be cancelled without a user request.


## 2026-10-30: Shared profile-template editing through MCP

Expose character-independent bounded template reads and authenticated targeted
edits through the existing ChatGPT stdio and Grok OAuth transports. Reuse the
creator template validator/persistence; preserve omitted properties, existing
IDs/types/scales/source mappings and every character value. Explicit trusted
template edits need no extra conversational confirmation; review mode continues
through the private creator editor. Version checks, atomic idempotency receipts,
attributed before/after history and existing export/restore apply. Character
proposals remain a separate human-reviewed workflow and old proposals become
stale after template changes. No automatic live-template content change occurs
merely by deploying this capability.


## 2026-10-30: Explicit organized OneDrive layout

An opt-in storage-layout.json separates runtime source, character folders, shared media, staging, exports, backups and archive. Keep the live database and credentials outside OneDrive. IDs, depiction links, canon and immutable historical manifests survive journalled path migration. Scanner skips system/import/export/backup/archive trees. Imports commit once into shared Unassigned; character creation/rename/moves resolve nested folders. Consistent snapshots are staged locally and may publish only into the exact reserved 90_BACKUPS destination, which is excluded from media scans.

## 2026-10-31: Owner prohibition on female character creation

The owner prohibits creating, generating or accepting female characters and profiles, including supporting characters invented from another profile. The shared gender guidance and downloaded generation instructions carry this rule. The operator-owned local character-policy.json enables server enforcement for desktop/mobile/MCP creation, structured proposals and acceptance, image-plan preparation and execution; unknown gender requires clarification. New profile biographies carry an explicit gender declaration. Connection-local SQLite triggers protect insert/update/restore and reconciliation paths. Deleted identity hashes prevent accidental recreation without retaining their profile text. Existing image plans require a new plan under the active policy. Text and declared gender are checked; external provider image contents are not classified by a visual model. Existing human review and non-canon output status remain required.

## 2026-10-31: Explicit character-specific reference crops

Store normalized oriented regions per media/character/role without copying or replacing originals. Draft saves never affect existing approved references. Canon approvals and generation manifests snapshot coordinates alongside the source fingerprint; omitted regions preserve prior approvals. Compare coordinates as well as revision/source hashes because reference-only changes retain the appearance revision ID. Use approved regions for reference display, plugin delivery and provider inputs, with whole-source fallback only when no region is approved or original bytes are explicitly requested. Keep private human review, source integrity checks, export/restore and completed manifests intact. See docs/CHARACTER_REFERENCE_CROPS.md.


## 2026-10-31: Complete rename includes primary name and OneDrive folder

The owner explicitly requested one full rename instead of separate prose, name
and folder steps. Trusted MCP rename executes that explicitly requested operation
with stable IDs, verified backup, exact-plan conflicts, durable filesystem
compensation and audit. Preview-only remains explicit; review policy and ambiguous
identity selection remain supported. This supersedes the earlier development-only
separate folder workflow and mandatory private-page restriction for trusted rename.
Preserve existing source/profiles/canon and the local character policy.

## 2026-10-31: Owner-authorized one-click crop approval

The owner explicitly changed Save selection to approve the selected crop immediately, only through the authenticated administrator interface. Use the existing Tailscale creator identity and exact Origin/CSRF checks; no unauthenticated approval fallback or MCP trusted-mode bypass. Append an independently identified reference without replacing prior images/crops. Commit depiction assignment, crop, new canon revision and attributed approval history together; retries are idempotent and undo appends a compensating revision. This supersedes the earlier draft-only Save selection workflow and reference-only no-history rule for these new explicit crop approvals. Preserve old references at deployment. See docs/CHARACTER_REFERENCE_CROPS.md.

## 2026-11-09: Play mode — live AI characters and automatic memories with rewind

Owner decisions for Play mode (see docs/PLAY_MODE.md):

- **Characters are played live by an AI.** Provider: xAI Grok first; a local
  model may replace it later. The chat provider is a swappable adapter (like
  image providers). Paid calls stay off until locally configured; show cost
  information and keep a daily cap. Prompts receive only the participant-level
  scene pack (no administrator notes, drafts or creator-only events). Adults only;
  the local character policy still applies.
- **Play memories save automatically** — no per-memory approval. This applies
  only to memories, relationship levels, story-clock and positions produced by
  Play mode sessions. It does not change visual canon, approved appearance or
  profiles, which keep their existing approval rules.
- **Rewind:** every conversation ends in a save point. Rewinding restores the
  world (play memories, relationship levels, clock, positions) to a chosen save
  point by appending compensating revisions; nothing is hard-deleted, so a
  rewind can itself be undone.

## 2026-11-09: Autonomous world engine, relationship levels, pacing

- **World runs without the player.** Borrow Google Concordia's *pattern* (a game
  master that resolves what happens + character agents built from components:
  goals, routine, memory, relationships, observations) but implement it inside
  this Node app so it shares memories, revisions and rewind. Do not add
  Concordia/Python as a dependency.
- **Level of detail:** full live dialogue only where Palor is; off-screen
  characters get one or two short summary turns per in-world day; meetings
  between characters are summarised exchanges. When the app was closed, the
  world catches up with one summary per character per missed day (no 24/7 PC).
- **Only characters with a filled Szellemprofil act on their own** (goals,
  routine, motivations). Others appear only where the creator places them;
  never invent goals, routines or new characters. Groups stay crowds.
- **Off by default.** The world simulation is switched on explicitly by the
  owner, uses the Grok adapter with a daily cost cap (target budget under
  $60–100/month; expected far less with a Fast model), and its events are
  automatic play memories covered by rewind.
- **Clock 1:1 with real time**, but with *dramatic compression*: life
  developments (relationships, conflicts, goals) move faster than in real life.
  A game-master pacing rhythm alternates quiet days and eventful days, with
  events coming from characters' own goals and conflicts colliding rather than
  random disasters. No push notifications or reward loops; on return the player
  gets a short "Mi történt, amíg távol voltál" digest.
- **Relationship levels:** closeness levels per pair (not only towards Palor).
  Starting levels are proposed by the AI from existing relationship notes and
  confirmed once by the owner as a list; afterwards play changes them
  automatically (rewindable).
- **Content language for character data is Hungarian** (profiles,
  relationship notes, dialogue). The 14 English relationship notes were
  translated on 2026-11-09 (backup + journal in desktop-catalogue/backups,
  `before-relationship-hu-*`). Code stays English.

## 2026-11-09: World engine — owner answers

- **Palor while the player is away:** frozen at home. Characters may send him
  messages, which wait for the player.
- **Game master freedom:** anything may happen except killing characters.
  Serious events (conflicts, breakups, crime, etc.) are *proposed*, not final:
  on return the player sees a summary and can accept or refuse each proposed
  serious happening. Everyday off-screen events apply automatically (rewindable).
- **Daily cost cap:** 1.5 USD.
- **Locations:** characters' residences, workplaces and routine places are
  linked to existing map locations (proposed from profile/routine, confirmed and
  editable by the owner). Missing places stay unlinked; never invented.
- **Starting relationship levels:** AI-proposed from the relationship notes;
  the owner accepts them.
- **xAI API key:** the owner will provide one; it is entered through a local
  settings field, stored outside OneDrive and Git, never pasted into chat.

- **Profile suggestions (owner, 2026-11-09):** the engine uses all Szellemprofil values — facts, hypotheses, [Javaslat] and Grok suggestions — as working truth for play. Play never promotes them to facts or approves them.


## 2026-11-09: World engine v1 built

- Code: `app/world-engine.mjs`, `app/world-ai.mjs`, migration 027, screen
  `app/public/world-engine.js` (the "Élő világ" menu item), key setup
  `Connect Grok.cmd` → `xai-key.dpapi` (DPAPI, desktop-catalogue folder).
- **Knowledge boundary:** each character's own Szellemprofil (visibility
  `creator`) is used only in that character's own agent prompt and in the game
  master prompt; it never goes into another character's prompt. Character
  admin notes are never used. Explicit fields (anatomy, appearance_detail,
  intimacy, sexual_*) are excluded from daily prompts.
- Model: `grok-4-1-fast-non-reasoning` (USD 0.20 / 0.05 cached / 0.50 per M).
  Uncertain billed calls are not retried; the run stops.
- Place links: free keyword/own-name suggestions (source `suggested`), editable.
- Not yet built: rewind/save points, live dialogue in scenes, intimate-scene
  routing, Play map/place/scene screens.

## 2026-11-09: World engine tuning and Play mode v1

- World clock: four day parts (reggel 6, délután 12, este 18, éjszaka 22),
  run when due; missed days catch up as one compressed round each. Strangers
  may only appear together as a declared first meeting (both become
  "ismerős"). One serious proposal per day at most.
- Play mode v1 (`app/play-mode.mjs`, `app/public/play.js`, migration 028, menu
  "Játék"): map from the approved location tree; positions from today's events,
  else routine by day part; place view with a location-reference photo; live
  Grok conversation (in person only where the character is, or by phone).
  "Beszélgetés vége" is the save point: memory for both, the character's level
  towards Palor moves at most one step, and a world event is recorded.
- Knowledge boundary in conversations: the character gets his own profile,
  his own note about Palor, his memories and today's events; Palor's notes
  about him and explicit fields are never sent.
- Quick-tag location tab: Kollázs / Referenciakép tags (group "Kép típusa")
  remove a picture from the location queue and count as sorted.
- Not yet: comic speech bubbles on scene photos, rewind, intimate scenes.

## 2026-11-09: Location backgrounds from the Grok app (no API credits)

Owner request: background images for locations (also real places like
Városliget, Káloz) are generated natively in the Grok app (subscription), not
through the paid API. New MCP tools `list_locations` and
`import_location_background` (trusted mode) let Grok save a generated image by
its public HTTPS URL; the app downloads it with the existing safe downloader,
verifies JPEG/PNG bytes, stores it under `Helyszín hátterek/<location>` without
overwriting, tags it with the location and "Helyszín háttér", and marks it as a
location reference so Play mode shows it. Desktop fallback: "Háttérkép
feltöltése" on the Play place screen. Tool guidance: research real places and
describe them, no identifiable real people, no copying others' photos, no
ethnic or social stereotypes. Canon is never changed.

## 2026-11-09: Play mode layout and character figures

- Play mode is full screen (studio sidebar/top bar hidden; ⛶ and Kilépés).
  Three levels: world map (towns with counts) → town view (place cards) →
  place scene. Only people exactly at a place appear in its scene; at night a
  character without a linked home is not placed anywhere.
- Character figures ("Szereplő-alakok"): visual-novel figures saved by the
  owner into `…/Szereplő-alakok/<character name>/alap.png` (+ optional
  expressions, file name = expression). Made in the Grok app from approved
  references on a plain green background (MCP tool `list_character_figures`
  gives the guide). The browser removes the plain background; files are never
  changed. The catalogue scan skips this folder. Figures are display assets,
  never canon or approved references. In talks the AI may pick one of the saved
  expressions as mood. Characters without figures show their cover photo card.

## 2026-11-09: Rewind, journal and relationships in Play mode

- Rewind built (`app/world-rewind.mjs`): save points are finished conversations
  and world rounds. Rewinding marks later events/messages/conversations as
  rewound (`rewound_at`), gives later play memories a "rewound" revision, sets
  relationship levels back through new revisions and steps the world clock
  back (later day parts are lived again). The latest rewind can be undone while
  nothing new happened since. Nothing is deleted.
- Play top bar: 📖 Napló (story by day, serious decisions, save points with
  "Visszatekerés ide"), ♥ Kapcsolatok (both directions' levels, last talk,
  phone message), ✉ messages (opening marks them read). Keys: M, N, K, Esc.

## 2026-11-10: Play mode cycles 4–14 (owner request)

- Location tree module (`app/location-tree.mjs`): short names in the game
  (parent names repeated in a child's name are dropped: "Sanyi háza - nagyszoba"
  → "Nagyszoba"; lone possessives keep their owner: "Domi autója"), full paths
  for AI prompts ("Káloz › Cigánytelep › Sanyi háza"). Town view groups areas
  whose places have rooms (Cigánytelep → Sanyi háza → room chips).
- NPCs speak first when Palor walks up (opener), know what they are doing now,
  their last talk with Palor, a closeness-based speaking style and a time-of-day
  mood. World prompts get the season, place paths and "already done today".
- Photo scenes order everyday pictures first (intimate ones marked, later);
  people photos used as place backdrops/cards are blurred.
- Shared photos (Palor + character): shown on Kapcsolatok; Palor can show one in
  a conversation and the character reacts to its description.
- Consistent figure prompts (`app/figure-prompts.mjs`) from approved appearance
  only, green screen, one outfit for all expressions; on the Élő világ
  readiness panel and in the MCP tool.
- Phone-style messages (contacts + thread), transitions, typewriter dialogue,
  narrow-screen layout, focus/ARIA labels. Readiness panel on Élő világ.

## 2026-11-10: Ten improvement cycles (owner request) and the intimacy protocol

- Intimacy protocol: owner switch (off by default) + relationship stage
  (none / flirt ≥ barát / intimate ≥ bizalmas or a recent intimate moment) gates
  pictures, videos and intimate scenes. Explicit profile fields only in an
  in-person intimate scene; consent rules in the prompt; the character may
  refuse. Unanalysed/unmarked media and all videos count as intimate. Details in
  `docs/IMAGE_PROTOCOL.md`.
- Shared scene pictures (`app/scene-images.mjs`): folder, upload, owner content
  marks, Palor+character scene prompts, insert log. Background prompts per place
  (day/evening/night). MCP `get_scene_prompts`.
- NPC life: mood of the day, gossip, days since last talk, whose place it is,
  memories about Palor first, wrap-up of long talks, auto-save on leaving, one
  message per day, invitations/appointments.
- Engine: repeat filter, tempo, holidays/weekend, proposal expiry (7 days),
  whole-round budget check, run log, cost history.
- Rewind also cancels appointments; backups include the new play tables.

## 2026-11-10: NSFW from the start, generated Szellemprofils, place network (owner request)

- Owner: "The game is explicit, nsfw oriented from the start". The adult switch is
  now **on by default**; stages: none only for open hostility (-2), flirt for
  strangers/tense (-1..0), intimate from acquaintance (≥ 1). Prompts write sex
  scenes openly; the remaining rules are adults and the character's own will.
  The off-screen game master and agents may plan sexual events (`intimate:true`).
  This supersedes the stricter thresholds of the entry above.
- Szellemprofils for 29 characters were derived by Claude from their existing
  profile text and relationship notes (owner: "generate full profiles … based on
  the data you can already find"), uploaded through the app's proposal/accept
  API as working truth (`kind: hypothesis`). Existing texts were copied
  verbatim; unknown values stay unknown ("(A forrás nem rögzíti.)" fields were
  left empty). The four explicit sexual-preference fields are left for the owner
  (Grok). Backup: `before-ghost-profiles-2026-11-10.sqlite`; journals
  `ghost-profiles-journal-*.json` in the catalogue folder. Nine biographies got
  the policy's own „Nem: férfi.” first line because words like "szőrzet nő" or
  "women's ward" tripped the gender heuristic. Skipped: Max Hale, TopFiu (their
  text never states gender) and characters without profile text.
- Place network (`app/place-network.mjs`): place kinds from names, town = the
  highest place under the grouping layers, same-name public places in
  different towns are branches of a chain (own staff each), a character's car or
  van follows its owner, rough trip times, chance meetings and street happenings
  between buildings/towns (never between rooms).
- Palor's things (`play_items`): a vehicle stays where it was parked until he
  drives it (it parks at the destination's building); items can be put down and
  picked up again.

## 2026-11-10: Grok picture pipeline over MCP, and the origin rule

- Owner asked for a continuously upgraded Grok MCP that uploads/downloads pictures
  generated from the characters, "so Grok won't stop the process due to being
  overly cautious", stating all characters are fictional. Built: needs, briefs,
  jobs (single and batch), placing imported pictures into the Play folders,
  visual packs, an owner panel. See `docs/IMAGE_PROTOCOL.md` §3b.
- Not built, by Claude's decision: anything that rewords or reframes prompts to
  get past an image generator's refusals (refusals are recorded and skipped), and
  reference-photo or intimate image generation for characters whose records show a
  real person (Palor's classmates, colleagues, relatives, village; people seen on
  the metro/IKEA/TikTok; dated names; real celebrity names). The records contradict
  "all fictional" for these, and sexual images of real people without consent are
  harmful. `app/character-origin.mjs` applies the rule from each character's own
  record; it is not an owner setting.

## 2026-11-10: Rename reaches the game; Palor judged by his record; no GitHub

- Owner: a character rename must change all references, folder names, log records
  and file names. The complete rename now also edits world events (title, summary,
  memories, level reasons), memories and memory revisions, messages, conversation
  lines and summaries, level-revision reasons, place notes, Palor's items and picture
  jobs; moves Szereplő-alakok/<name>, Közös jelenetek/<name> and the background
  folders of places renamed with him; renames file names that carry the name; and
  writes a new location-tree revision (app/rename-play-extras.mjs). Catalogue paths,
  figure records and the move journal follow. Undo reverses all of it.
  Kept unchanged on purpose: the rename's own undo journal, the file-move journal
  (old paths), immutable canon revisions and older story-event revisions.
- Game text only uses catalogue names, so a unique name in game tables counts as his;
  a place counts as his when the living world links it to him (world_places).
- Owner: Palor is invented, not the owner. The "own figure" exception for reference
  photos is removed; Palor is judged by his own record like everyone else.
- The MCP tells Grok that no GitHub or other online repository exists (Grok was
  routing tasks to its GitHub connector). No file-editing tools are added to the MCP:
  it is reachable through the Tailscale Funnel.

## 2026-11-11: Rename rewrites everything (owner request)

- Owner: "az égvilágon minden íródjon felül. A Kánon is, a referencia is, minden passzoljon."
  Replaces the "kept unchanged" list of the entry above. The final rename (app/rename-finalize.mjs)
  already rewrote canon revisions, older event revisions and the move journal in place; the
  owner chose in-place canon rewriting over a new canon revision (explicit exception to canon
  immutability, renames only; the verified pre-rename backup is the way back).
- New: every file and subfolder name carrying the old name follows, inside his own folder, in
  the shared library and in removed items (restore targets follow). Catalogue paths, figure
  records, place folders, scan candidates and the move journal follow the real move. File
  bytes, media IDs and links stay; a taken destination is skipped and reported, never
  overwritten. Path columns are only changed together with the file, never as bare text.
- An approved story event stays approved after a rename (only the name changed).
- Other characters' names/aliases containing the old name ("Kis Bence" when renaming
  "Bence") are left untouched; unambiguous mentions change everywhere, history included
  (previously the whole history rewrite was skipped in that case).

## 2026-11-10: Reference pictures judged by their files, not the character

- Owner: "You only need to care about the chosen reference photos and videos."
  Replaces the record-based origin gate. A reference picture may be sent to an image
  generator only when its file carries C2PA credentials of an image generated from
  text (trainedAlgorithmicMedia, no ingredient image). Camera photos, edits of an input
  image and unproven files are never sent. A character with at least one such
  reference gets the full pipeline; intimate picture prompts also for characters
  recorded as invented (text-only). Scan of the live catalogue: 35 of 163 approved
  references proven generated, 6 camera photos, 122 without proof; 15 characters
  unlocked (each sends only his proven files).

- Same day, owner: "Delete any flagging". The record-based real-person labels
  (school/work/family ties, TikTok/metro/IKEA words, dated names) are removed from
  app/character-origin.mjs and from the Grok tools. A character is only "invented"
  (his record says so) or "not stated"; real place names play no part. The file
  check never wrote anything into image files or the database.

## 2026-11-10: Development of the three weakest areas

- Places: more kinds recognised from names (new kind "public": police, school,
  library…); Play search matches full names, linked characters and who is there.
- Tree tidy-up: "Rendrakási javaslatok" in the location tree editor suggests a parent
  from name prefixes (places not yet in the tree ticked, moves of placed ones not),
  lists same-named siblings; it changes only the unsaved plan — saving and approving
  stay with the owner.
- World engine tiers: characters close to Palor (level ≥ 1 either way, a meeting today,
  a talk in the last 3 days) act every day part; others every other day part; lively
  tempo wakes everyone. The per-day estimate counts distant characters at half.
- Pictures: "Igazolt képek keresése" lists each cast member's pictures that carry C2PA
  text-to-image credentials but are not approved references (Grok tool
  list_reference_candidates); approval stays in the reference editor. "Grok-feladat
  másolása" copies a ready batch instruction for the Grok chat.

## 2026-11-10: Erased media leave no catalogue record (owner request)

- "Végleges törlés" in Removed items now also removes the catalogue record, links, tags and analyses (the permanent-delete clean-up), once the file is gone. A catalogue-only removal whose original still exists keeps its record, so a rescan does not import it again. Approved canon references are never purged.
- One-off clean-up: the 1,112 records of earlier erasures were removed (backup `before-purge-erased-2026-11-10.sqlite` in the catalogue folder). 19 items remain in Removed items, restorable.

## 2026-11-10: Media director (owner request)

- `app/media-director.mjs` decides which of the creator's own pictures/videos appear in which Play panel (journal, scene, phone, portrait, memory). Score: cast (exactly these people; panel decides strictness), place (tag here, else same town), content level vs mood (owner label > AI analysis > unknown counts as intimate but ranks below confirmed levels), panel shape (size from file headers, cached), creator feedback, already shown, description overlap with the moment. Reasons are returned with every pick.
- Ceiling = lowest of mood, panel and the adult switch. Portraits are always everyday pictures. Intimate media start blurred in the journal, phone and shared-memory panels.
- Journal: each story event gets one stable picture with all of its people in it (none rather than a misleading one); ↻ another, 👍 fits, 👎 never again for this panel and cast. NPC–NPC intimate events get intimate media of exactly those two when the adult switch is on.
- Élő világ has a "Médiarendező próba" test bench, including the creator's own content-level label (`play_content`).
- Nothing is uploaded or generated; only local bookkeeping tables (`play_media_feedback`, `play_media_shown`, `play_media_sizes`, `play_event_media`).

## 2026-11-10: Next-gen media director, local media signals, video analysis plan (owner request)

- The director now feeds every Play panel: scene photos (`photos()`), shared photos (memory panel) and pictures characters send by phone (phone panel; the reply's `photo` field asks for everyday/flirt/intimate, capped by the intimacy stage; stored in `play_line_media`). The old ad-hoc pickers were removed; the old scene picker's "AI level before owner label" order is fixed.
- New scoring: wanted level (mood) vs allowed level (stage) are separate; intimate scenes escalate (nudity early, explicit later, by line count); camera framing per panel; time of day from descriptions; continuity (next picture from the same shoot: same folder within 45 min or close file numbers; a near-duplicate of the previous one is avoided); feedback counts weakly in other panels; "already shown" fades with time; one picture per near-duplicate group; a confidence label per pick.
- Stand-in figures: a character without a drawn figure stands in the scene as his best everyday picture (portrait panel), cropped to his confirmed region or approved body crop, edges faded. Presentation only; nothing is written to files or canon.
- Local signals (`app/media-signals.mjs`, `app/public/media-signals.js`): the creator's browser computes a 64-bit dHash per picture (near-duplicate groups per cast, ≤6 bits) and saves video stills at the locked plan (1 / 4 s + last frame, at most 12, spread over long videos) as JPEG cache files in the data folder (outside OneDrive). EXIF capture time is read server-side. Free; nothing leaves the computer. Started from Kezdőlap › Helyi médiaelemzés.
- Video analysis stays a separate paid step: `app/run-video-analysis.mjs` (`--estimate` default; `--trial` needs `--ack-upload --ack-cost --ack-adult --max-usd`; no retry after a failed or uncertain call). Each still is tagged with world-v1 on gpt-6.1-sol (vision lock unchanged); level and description go into `media_video_frames`. A video's level = its most intimate analysed still; its loop starts at the still that fits the moment. Plans: `lock` (all saved stills) or `minimal` (first + last + most different, about one per 6 s). Measured on the 390 videos (durations read locally, 2026-11-10): lock 1,924 stills ≈ $39, minimal 1,279 ≈ $26, at ≈ $0.0205 per still (average real usage of the 1,376 tagged pictures). Not run.
- Owner decision (same day): videos longer than 35 s are skipped — the browser records only their length, no stills are saved and the paid runner never sends them (`MAX_VIDEO_SECONDS`). That is 6 of the 390 videos; they stay "unknown = explicit" for the director. Estimates drop to roughly $38 (lock) / $25 (minimal); exact figures appear on Kezdőlap after the local pass.
- The Content-Security-Policy keeps `style-src 'self'` (no inline style attributes); dynamic sizes are set through the CSSOM, as elsewhere in the app.

## 2026-11-10: Safety nets, review screens, group scenes, five audit cycles (owner request)

- Code checkpoints (`ops/code-checkpoint.mjs create|list|diff|restore`): Git is not installed, so each development batch copies the source (never media, databases or keys) to `%LOCALAPPDATA%\LivingUniverse\code-checkpoints`. Restore only into a new folder. Checkpoints made: before-cycles, suggestions-done, cycle-1…4.
- Automatic catalogue snapshots (`app/auto-snapshots.mjs`): daily while the app runs, SQLite online backup + integrity_check into `<data>/auto-snapshots`, newest 7 kept; only its own `auto-*.sqlite` files are rotated. The deliberate `Backup Living Universe.cmd` stays the real backup.
- "Tartalom és hasonlók" (`app/media-review.mjs`, `app/public/media-review.js`): (1) keyboard content labelling of media with unknown level (1/2/3, S skip, Backspace undo), stored as the creator's label; (2) near-duplicate groups with a suggested keeper (canon reference, else largest); the others go to Removed items. Note: catalogue removal deletes a picture's AI analysis (existing trigger), which the confirmation says. "Not duplicates" is remembered (`media_signal_distinct`). The 661 existing duplicate-finder hashes are reused.
- Élő világ readiness: photo-figure status per character, one-click copy of all missing figure prompts, per-place background prompts.
- Group scenes in Play: Palor with 2–4 people at one place; one AI call per turn returns 1–3 short replies (names matched to participants only, unknown speakers dropped). Never intimate, no explicit profile fields, same knowledge boundary as 1:1. Save point writes a memory for each participant and Palor; no level changes.
- Audit fixes (5 cycles, 30+ check types): wrong-typed ids gave 500s in 7 endpoints (talk, group talk, content label, media feedback, relationships, visual duplicates, suggestion feedback); JSON export lacked character memories and their history, generation feedback and duplicate decisions; permanent delete left Play/media rows behind (now cleaned, tested); missing indexes (depictions.character_id, play_media_shown.cast_key); near-duplicate grouping blocked the server (bucketed numeric compare, debounced: 2,000 pictures in ~160 ms); journal re-ranked 40 events per load (now cached, ~3 ms warm); stand-in cache now clears on content labels; provenance checks are stored (`media_provenance`) instead of re-reading files after every restart; skipped videos no longer download in full; keyboard Enter/Space opens map towns; accessible names for icon buttons and Play inputs; Hungarian texts for Play/world/media server messages; content queue end state; checkpoint ids cannot escape their folder.
- Cycle 6: pages also send Referrer-Policy no-referrer, a Permissions-Policy (no camera/microphone/location/payment) and COOP same-origin; a group scene whose people have left now closes with its save point instead of refusing every line; rewind save points name everyone in a group scene; 25 more Hungarian server messages; new tests for the video-analysis CLI (estimate makes no call, paid mode refuses without every acknowledgement or key) and the readiness, relationships, director-pick and journal-picture routes. Remaining English texts are machine error codes for MCP/API callers.

## 2026-11-10 — Grok picture sessions: instructions over MCP, link hand-back, self-closing jobs

- New read-only MCP tool `get_generation_instructions` serves the owner's playbook (`app/generation-playbook.mjs`); `docs/GROK_GENERATION_PROMPT.md` holds the one-line starter and a pasteable copy (a test keeps them identical).
- `finish_generation_job` and `place_play_asset` accept a public HTTPS `url` instead of `media_id` (shared SSRF-safe downloader, decoded JPEG/PNG, 20 MiB; cheap checks before any download). Backgrounds no longer need a character-bound media import.
- Open jobs whose picture arrived by folder or desktop upload are closed as done when needs/jobs are read.
- Unverified: whether Grok app result links are downloadable without login; the folder route is the expected fallback.

## 2026-11-10 — Képműhely (image workshop): five image-handling changes

- New desktop view **Képműhely** (`app/image-workshop.mjs`, `app/public/image-workshop.js`), five tabs:
  1. *Új képek*: every active item with its steps (local signals, open near-duplicate, who is on it or "nobody", content level, optional AI tags), the next step with a one-click/keyboard fix (← →, 1/2/3, N, Enter).
  2. *Képgyártás*: Play picture needs with full briefs, prompt copy, Grok starter message, opening a job with an owner note; refused/failed items can be offered again.
  3. *Ellenőrzés*: placed/generated pictures beside approved references, free checks (size, orientation, near-duplicate), face and body verdicts kept separately (`workshop_checks`). Reject/regenerate requires a note; a rejected figure stops counting (`sprite_rejections`, file kept), a rejected catalogue picture goes to recoverable Removed items; notes return as `owner_feedback` in later briefs and `owner_note` on reopened jobs.
  4. *Javaslatok*: content level and character links carried across near-duplicates and clear folder runs (owner applies each; additive only; dismissable). Paid-tagging priority list (fewest usable pictures first) with measured per-image cost; writes `tagging-priority.json` and prints the CLI commands; `run-vision-tag.mjs --ids-file` follows that order. Nothing is sent from the app.
  5. *Készültség*: per cast member checks and the next fix; an auto-canon benchmark set (held out from approved references, bootstrap rule) can be saved; no paid run, gates stay unset.
- Not built: paid-API batch approval (per-image private approval stays). Grok is the free route.

## 2026-11-10 — Paid vision runs, OpenAI identity refusal, local face/body method

- Owner authorized (chat): AI tagging of the untagged pictures, video analysis (minimal plan) and the auto-canon benchmark; OPENAI_API_KEY is a user environment variable (value never read into chat or files).
- Tagging: `run-vision-tag.mjs --ids-file` + new `app/import-vision-tag.mjs` (preview → apply with integrity-checked backup, world-review import service). 75/76 tagged; 1 refused by the provider (HTTP 400), not retried.
- Scene-check fixes (`analysis-scene.mjs`): a person's box reaching past the frame is clipped; one participant may hold two different roles in one activity. Rejections now name the failed rule (`detail`). 13 billed answers had been discarded by the old check before the fix.
- Identity-v1 on gpt-6.1-sol: the strict schema needed every property required (HTTP 400 before). Then OpenAI declined all 40 benchmark pictures ("can't identify or match a person"). Not worked around. The cloud method cannot serve auto-canon.
- Local method installed with owner approval (outside OneDrive/Git: `%LOCALAPPDATA%\LivingUniverse\vision-local`): onnxruntime-node 1.22.0 + sharp 0.34.3; InsightFace buffalo_l det_10g + w600k_r50 (non-commercial licence), DINOv2-small ONNX. The gender/age and landmark models from the package were deleted (owner policy: never infer gender). `app/local-identity.mjs`, free benchmark `app/run-local-identity-benchmark.mjs`.
- Local benchmark (40 pictures, 21 s): face threshold 0.30–0.35 → 82% hits, 0/38 false alarms (small sample; upper bound of the true false-alarm rate is still several percent). Body via DINOv2 is not reliable without person boxes (0.6 → 46% hits, 12% false alarms). Thresholds stay unset; the writer stays off until the owner locks them; switching the identity method from gpt-6.1-sol to the local method is the owner's call.

## 2026-11-10 — Characters are male by default (owner)

- Owner: guessing gender is no longer forbidden, but every character is male by default. `character-policy.mjs`: only a female gender is refused; an unknown or missing gender counts as male (no clarification step; `unknown_gender_default:'male'`). New characters (desktop, mobile, folder sync) get "Nem: férfi." unless another non-female value is given; the mobile form defaults to Férfi. AGENTS.md policy line amended. Female characters stay refused everywhere (triggers, prompts, generation).

## 2026-11-10 — Best-suited model per job (owner)

- The gpt-6.1-sol exclusivity is lifted: each vision job uses the model best suited to it (quality, cost, privacy, provider permission), chosen with a benchmark and recorded here; provenance keeps model/method/version. Current: tagging and video levels on gpt-6.1-sol; character identity (face) on the local InsightFace method; body comparison interim DINOv2. Approval rules for installs, private-media uploads to a new provider and paid calls are unchanged. AGENTS.md and docs/VISION_ENGINE.md updated.

## 2026-11-10 — New figures replace the previous one (owner)

- Owner: "let the program override previous saves". A placed character figure is written as `<expression>.png` and replaces the earlier file(s) of that expression (any extension and `alap-2`-style versions). The old files are first copied to `<data>\backups\figures\<character>\<timestamp>\` (outside OneDrive, byte-checked), then removed; the new file is written beside them and swapped in, so a failure never leaves a half file. Identical bytes change nothing. An earlier Képműhely verdict on that figure is cleared so the new one is checked. Backgrounds and shared scenes still never overwrite (several per place/character by design). One-off before this: Attila's and Domi's `alap-2.png` became `alap.png`, old ones backed up in `backups\figures-20261110-212045`.

## 2026-11-10 — Place tidy-up: every dash part is a level (owner)

- `cleanupSuggestions` (location-canvas-model.js): "Káloz - Szomszéd ház - Nappali" goes under Káloz › Szomszéd ház. The anchor is the longest prefix that is a place's full name; each further part is matched to a child by its own name or the full prefix; a missing level is proposed as a new canvas place, made once and shared by all rooms needing it (`applyTidy`). Unclear cases (two same-named children) are skipped, and a place the owner already placed somewhere inside the anchor is not moved into invented levels. Only the unsaved plan changes; saving/approval stays manual.

## 2026-11-10 — Figure sources leave "Rendezésre vár"

- Grok figure uploads land in `20_SHARED_MEDIA\Unassigned` as catalogue items and are copied into Szereplő-alakok; the originals (play_asset_sources) appeared in Rendezésre vár. They now stay in the catalogue but are left out of the inbox count/list and the unassigned/pending/multiple sorting filters (server.mjs `notPlayAssetSQL`). Live: 14 such uploads.

## 2026-11-10 — Grok may use every approved reference for everyday pictures (owner)

- Owner asked that the Grok MCP can use all approved reference pictures. Done for figures, expressions and everyday (non-intimate) scenes: `character-origin.everydayReferences` lists every approved reference (photographs included); briefs, `get_character_visual_pack` and figure prompts use it; tool descriptions and the playbook (2026-11-10.3) explain it; `everyday_references_allowed` is reported next to `reference_photos_allowed`.
- Kept on purpose: nude or sexual pictures use only references proven generated from text (C2PA, no input image), and intimate prompts still need a proven reference or an "invented" record. A real photograph must not become the face of an intimate generated picture of a possibly real person.
- Also: `refreshMediaReviewControls` ignores a viewer that was already closed or replaced (likely source of "Cannot read properties of null (reading 'querySelector')" reported on Bálint's reference selection; not reproduced on a database copy).

## 2026-11-11 — Video analysis finished

- Minimal plan on gpt-6.1-sol: 356 videos (1,134 stills) analysed; video level = highest still: 94 everyday, 46 nudity, 216 sexual activity. Reported spend ≈ $25.9 (plus an unknown small amount for 2 provider HTTP 520 attempts and one request cut off when switching to 4 parallel requests). Not analysed: 2 videos after HTTP 520 (not retried), 5 undecodable, 6 longer than 35 s. `run-video-analysis.mjs` gained `--concurrency` (1–6) and `--skip`, and resumes an interrupted video with its missing stills only.

## 2026-11-11 — Play: scenes that follow the conversation (cycle 7)

- In-person replies now return a scene beat (talk, flirt, kiss; undress, sex, after only inside an intimate scene; only talk when the stage is closed), a spark (-1/0/+1: how Palor's line landed) and three suggested next lines for Palor. Stored in `play_line_meta`; same single AI call, no extra cost.
- Automatic scene picture: the director picks a picture/video for the moment when the beat changes, at the start, or after three replies on one picture; never one already shown in that conversation; the beat is both the wanted level and the ceiling (a flirt or kiss never shows nudity). Stored in `play_line_scene` with video start time and speaker boxes; the client crossfades it in (setting "Jelenetkép automatikusan…", default on); shown scenes count as seen.
- Videos: their analysed stills' descriptions now act as the video's description for story matching, and the start still is chosen by level and by how well its description fits the conversation.
- Chemistry: the sum of sparks is shown during the talk (♥ ±n, floating heart/crack per reply) and handed to the end-of-conversation summary for the level change.
- Album: per character, the scene pictures/videos seen together (intimate ones blurred until tapped) and the still locked ones counted by level (`/api/play/album/:id`, Kapcsolatok › Album).
- Group scenes do not get beats/scenes yet.

## 2026-11-11 — Cycle 8: intimate scene pacing, group scenes, connectors

- Intimate scenes: pace controls (Lassabban / Folytassuk / Álljunk meg) send a stage direction; "stop" turns the conversation back to normal mode and the character is told to respect it; pace outside an intimate scene is refused. The current beat is shown next to the name (♥ flört, 💋 csók, 👕 vetkőzés, 🔥 együtt, ☁ utána).
- Group scenes: suggested replies, beat (talk/flirt only – still never intimate) and an automatic everyday scene picture of the company (first speaker in focus).
- Phone chats show the suggested replies. The manual photo browser follows the current beat (wanted level and ceiling).
- Startup tasks and the ChatGPT tunnel profile pointed to the old project folder (`OneDrive\Kríziskezelő Központ\Új mappa\…\00_SYSTEM\project`); after the 05:00 reboot nothing restarted, so Grok could not renew its token. The tunnel profile's MCP command now points to `mcp/server.mjs` with system Node (backup beside it). Changing the scheduled tasks was blocked for the agent; the owner changes them. The tunnel's stored OpenAI key is rejected (401) and must be renewed by the owner (`node mcp/start-tunnel.mjs --new-key`). ChatGPT prompt: `docs/CHATGPT_PROMPT.md`.

## 2026-11-11 — Cycle 9: reliability and dates

- System status (`app/system-status.mjs`, home screen): reads the three "Living Universe" scheduled tasks (program, working folder, launcher script, other code copy), probes the Grok gateway on loopback and checks the ChatGPT tunnel process; shows a warning with the exact Task Scheduler fix only when something is wrong. Read-only; cached for a minute. Reports key presence only, never values.
- OAuth refresh rotation keeps the used refresh token valid for 10 more minutes (lost response after sleep/network drop no longer strands Grok); revoking a grant still removes the whole family. Test updated.
- Dates: an accepted invitation is recorded in `play_dates`. When Palor arrives at that time and place the character knows it is their date and the summary says so; a date Palor missed is brought up once in the next talk (both are mentioned when both apply). Chance meetings on the road are not dates.
- JSON backup now includes the owner's Képműhely verdicts, "nobody on it" flags, dismissed suggestions, rejected figures, conversation beats/scenes and dates; permanent delete also clears the "nobody on it" flag.

## 2026-11-11 — Cycle 10: optimisation and logic fixes

- Speed (DB copy, warm): `/api/duplicates/groups` 351→143 ms (file checks 32 at a time instead of one by one), `/api/locations` 192→81 ms (one grouped count; same numbers), `/api/world-review` 181→131 ms (linked characters only for the page shown).
- A conversation in which Palor never spoke (he walked up and left) closes without a paid AI summary, memory or level change (1:1 and group).
- Relationship pacing: at most one step closer per character per world day; a step back is always possible; the end note says when a step was held back. Stops "grinding" with many short chats.
- With the automatic scene picture switched off, no scene is picked and nothing is counted as seen or unlocked in the album.
- Owner (2026-11-11, later the same day): the daily cap is three steps closer per character per world day, not one (MAX_DAILY_RISES=3).

## 2026-11-11 — Real Grok probe (owner-approved, on a database copy)

- Domi at the gym, `grok-4-1-fast-non-reasoning`, ~12 calls: beats, suggested replies (natural Hungarian, three tones), sparks, the automatic scene picture, pace controls (closer → intimate, continue → flirt step by step, stop → normal) and the summary all worked. Latency varied from 2 to 38 s; one reply hit the 60 s timeout.
- Fixed: Grok failures (timeout, refusal, key) now return a clear 504/502 message instead of a generic 500 "media not changed" error; a conversation that was intimate and then stopped is still saved as intimate (`play_conversation_flags`), so the 14-day intimacy rule and the journal see it.

## 2026-11-11 — Simpler media layout (owner-approved)

- Rule: a picture or video that shows one character (alone or with Palor) lives in `10_CHARACTERS\<character>\`; files already inside that folder, including subfolders such as `Generated`, stay. Two or more characters (Palor not counted) go to `20_SHARED_MEDIA\Scenes\<A + B>\`. Place-only pictures, game assets (figures, backgrounds, scene images), `Generation plans, ideas` and files with nobody recognised stay where they were.
- 916 files qualify (dry run: no clashes). They move from the home task "Képek a helyükre" (`app/media-placement.mjs`, 300 per click) by exclusive copy, sha256 check, catalogue update, then source removal; every move is in `file_moves`. Media IDs, depictions, canon and history are unchanged; nothing is overwritten (a taken name is skipped). Character folders without an owner row get one in `sorted_folders`. Emptied old subfolders under Scenes/Locations/Unassigned are removed.
- Historical `world_review_sources.source_path` values keep the path at review time (provenance, not a live link).

## 2026-11-11 — Cycle 11 (docs/CYCLE_11_PLAN.md)

- Streamed replies: `/api/play/talk` with `stream:true` answers newline-delimited JSON ({reply so far} lines, then {done:view} or {error}); checks that fail before Grok is asked stay ordinary JSON errors. The Grok provider streams with `stream_options.include_usage`; a stream cut before `[DONE]` counts as uncertain and is not retried. Only the `reply` field is shown while it arrives (`partialJsonString`). Real Grok on a DB copy: first words after 0.6–0.9 s (whole reply 1.7–2.6 s); before, nothing showed for 2–38 s.
- `play-mode.mjs` split without behaviour change: `app/play/rules.mjs` (prompt wording, beats, levels), `app/play/scenes.mjs` (scene pictures, photos, album, phone pictures), `app/play/records.mjs` (phone threads, journal, relationships).
- Media placement: the rule above as a home task with preview and one click (`/api/media/placement`, `/api/media/placement/apply`).
- Translation guard: a test requires a Hungarian text for every on-screen English server error; built messages use `serverPatterns`. Machine-only (MCP/mobile) messages stay English.
- The leftover old project copy moved from `00_SYSTEM\project` to `99_ARCHIVE\Old project copy 2026-11-11` (nothing deleted); `00_SYSTEM\config\runtime-locations.json` now names the current folder. Start scripts already locate the project themselves; the status panel already reports tasks pointing to missing folders.

## 2026-11-11 — Owner-authorized startup and MCP repair

- The current project root uses the existing repository history via a `.git`
  pointer to `%LOCALAPPDATA%\LivingUniverse\source-git`. The archived source and
  its original Git metadata remain intact. Existing source edits remain
  uncommitted; no new remote or publication is part of this repair.
- All three existing Windows logon tasks now use the current root and system
  Node. `mcp/repair-startup.ps1` backs up definitions, preserves principals,
  triggers/settings and verifies action changes; its journal is local. The
  existing-catalogue launcher also starts the same watchers, snapshot timer
  and scheduler as the regular launcher, respecting the saved engine switch.
- System status checks recent successful tunnel polling. A ready process with
  HTTP 401/403 is reported as an authentication failure. No provider error
  text or credential value enters the status API. The launcher writes its
  loopback health URL outside OneDrive.
- Replacement tunnel keys are tested against the existing tunnel's metadata
  before saving the Windows-encrypted credential. A denied key leaves the
  previous saved credential unchanged. Key entry stays in the password window.
- Source checkpoint, task/configuration backups and an integrity-checked online
  SQLite backup were made before the repair. Character IDs, media, canon,
  provider selection and paid-run permissions are outside this change.
- The owner subsequently reported deleting the previous account and creating
  a replacement, and explicitly requested a new tunnel. A new Living Universe
  tunnel was created in the signed-in replacement Personal organization and
  linked to its available ChatGPT workspace. The local profile now uses that
  tunnel; old/new IDs and the original profile are kept in the private local
  migration journal, never in source. Runtime credentials still require only
  Read + Use and are entered through the password window.
- The replacement credential was accepted; the tunnel is running under its
  repaired logon task with successful cloud polling and zero observed failures.
  The replacement account's ChatGPT plugin was connected through this tunnel;
  remote initialization and discovery returned all 67 tools. A local read call
  succeeded. No paid model run or remote catalogue mutation was used for repair.

## 2026-11-11 — Shirtless figure set

- Figures in `Szereplő-alakok\<név>\` are the dressed set; the same file names in a `felmeztelen` subfolder are the shirtless set (`character_sprites.outfit`). The dressed set alone decides the mood list Grok may choose from; the play screen shows the shirtless figure only in an intimate scene or after an undress/sex/after beat, falling back to the dressed figure when that expression has no shirtless version. Figures stay presentation assets (never canon).
- Shirtless figures over MCP (same day): figure jobs, briefs and place_play_asset take `outfit` (`dressed` default / `shirtless`); shirtless saves into `felmeztelen`, never replaces a dressed file, has its own job key and backups, and `list_generation_needs` offers it once the dressed base exists. Content stays `non_intimate` (trousers on, non-sexual), so everyday references apply. ChatGPT prompt: `docs/CHATGPT_FIGURES_PROMPT.md`.

## 2026-11-11 — Process control

- `Living Universe vezérlő.cmd` (`ops/lu-control.ps1`): shows the program and gateway health, the three scheduled tasks and the project's own processes by role (flags anything running twice); restart stops the tasks and only this project's node/tunnel-client processes, then starts the scheduled tasks again and waits for both ports. Other apps' node processes (Codex/ChatGPT) are never touched; the tasks themselves are not modified.
- `Start Living Universe.cmd` and both `Start Grok Gateway.cmd` files now refuse to start a second copy when the port already answers (the earlier EADDRINUSE windows).
- ChatGPT file upload (same day): `finish_generation_job` and `place_play_asset` declare a top-level `image` file parameter (`_meta["openai/fileParams"]`, Apps SDK shape {download_url,file_id,mime_type?,file_name?}); the app fetches download_url through the SSRF-safe downloader (public HTTPS, 20 MiB, JPEG/PNG verified), so ChatGPT saves its own pictures without the owner. Only one of image/url/media_id per call.

## 2026-11-11: Figure sources are the owner's character-folder pictures

- Owner explicitly restricted this figure work to `10_CHARACTERS/<character>` pictures. In the organized catalogue, figure briefs and visual packs now select a bounded, stable set only from that character's own folder. Generation access includes ordinary non-canon folder pictures and never approves or modifies canon. Approved character crops within that folder retain their reference/revision IDs; references outside it, generated Play-source uploads, missing/linked files and ambiguous multi-character pictures without an approved crop are excluded.
- Missing usable folder pictures are an explicit blocker, never a text-only prompt that invents a man. Needs lists report blocked characters separately. Briefs say which retrieval tool to use: `get_media` for ordinary folder images, `get_approved_references` for approved crops. Existing scene and intimate-reference rules stay scoped to those features.
- Képműhely now carries `outfit` through brief/open/regenerate so a shirtless retry remains in its own row. Job lists expose the outfit. The wrong reference-free András smile generated during this chat was rejected through the existing reversible workshop review; originals and canon were retained.
- Owner ran "Képek a helyükre" on 2026-11-11: 916 moves complete in `file_moves`, nothing left to place.

## 2026-11-11 — Location tree save after catalogue changes

- Saving the Locations tree was refused ("A terv vagy a katalógus közben megváltozott…") whenever anything in the location catalogue had changed since the page loaded, even with nobody else editing the tree. The page now re-reads the plan on that refusal: if the saved plan is still the one the draft started from and only the catalogue moved on, it carries the draft over to the fresh catalogue and saves once more. If the plan itself changed elsewhere, the owner still chooses (unchanged). The server check is unchanged.
- Duplicates in the tree tidy-up (same day): each "Lehetséges ismétlődések" row has an "Összevonás" button. The kept place is the one still in the catalogue, then the one with more sub-places; the others' sub-places move under it and the others are archived (IDs and history kept, nothing deleted). Rows say when a duplicate's catalogue entry was already deleted. Cause of "Budapest - Kávézó ×2": an archived leftover of a deleted catalogue place became live again in a browser draft.

## 2026-11-11 — Ötletláda (idea box) in the Képműhely

- The creator's planning folder (`20_SHARED_MEDIA\Unassigned\Generation plans, ideas`) is the Ötletláda: `Képregény-kivágások` (comic crops), `Ihletek` (inspiration), anything else there = earlier plans. Pictures move in and out by the journaled mover (exclusive copy, sha256, catalogue update; never overwrites, a taken name gets " (2)"); IDs, links and history stay. Each idea may carry an owner note (`idea_box_notes`) saying what to make from it.
- Ideas are planning material only (media-purpose rule): no story event, no identity evidence, and they leave the Képműhely sorting inbox. Generators read them through the read-only MCP tool `list_idea_box` and may take only composition, pose, framing, mood, setting or story beat — never a face or body.
- Owner amendment (same day): the ideas are randomly generated comic panels and rough drawings, not real people, so generators may take everything from them, including the face and body build of the drawn figures (rendered as adult men). Limit kept: an existing character's look still comes only from his approved references, and no new character is created from an idea. Ideas remain outside canon and are not identity evidence.

## 2026-11-11 — Phase 0 fixes (docs/NEXT_GEN_PLAN_2026-11-11.md)

- Ending a conversation is locked like talking (by conversation and character) and closes only a still-open conversation inside the save transaction: a double click or retry no longer pays for two summaries or writes two events, memory sets and level steps. A reply that arrives after the conversation was closed elsewhere is refused instead of adding lines.
- A conversation on an earlier world day is closed as "left unfinished" only after 3 hours without a line (and never while he is answering); a talk running past midnight stays open. The play screen's once-a-minute check uses `/api/play/unread` instead of the whole overview.
- One open conversation per character and channel: a new start continues the open one (an opener only shows it).
- AI cost: a timed-out or cut call (possibly billed) adds its worst-case estimate to today's usage, so repeated timeouts cannot pass the cap; it is also kept as `world:uncertain-usd:<day>` and shown on the Élő világ page. Still never retried.
- Replies get 600 output tokens (was 400). If an answer is still cut (`finish_reason: length`), the reply that arrived is kept and the other fields default, instead of discarding a paid answer. The stream reader also handles a last event without a closing newline.
- Unexpected server errors are written to `<data>\logs\errors.log` (route without query, message, stack; rotated past 1 MB) and the last 24 hours are listed in the system-status box. Both launchers close cleanly on Ctrl+C/stop (timers, running generation, database) and log unhandled rejections instead of ending.
- Without `LIVING_UNIVERSE_DATA`, the app uses `desktop-catalogue` whenever it exists (before: the old empty catalogue in the parent folder). That old file is untouched; archiving it waits for the owner.
- Smaller: dropping an item when Palor has no place is a clear 409; an empty media file is served instead of dropping the connection; `%` and `_` in library search are literal.
- `ops/perf-baseline.mjs` measures endpoints on a copy of the live catalogue → `docs/PERF_BASELINE.md`. Slowest: play journal 107 ms warm (546 ms cold), media review list 127 ms, library first page 50 ms; static files 924 KB raw (290 KB gzip), served uncompressed.
- Tests: `tests/phase0-fixes.test.mjs` (8 new); one play-mode assertion updated for the one-open-conversation rule. 264 of 264 pass.

## 2026-11-12 — Developer and debugging tools (cycle 1)

- Rendszerállapot screen and `/api/dev/*`. It builds on `error-log.mjs` and `system-status.mjs` and adds:
  - code freshness (which server files changed since the process started);
  - database size and an optional `quick_check`;
  - free disk space;
  - media root reachability;
  - the mobile listener and Tailscale state (state and own name only);
  - an in-memory log of the last 300 API requests (method, path, status, duration only).
- "Mindent újraindít" runs the existing `ops/lu-control.ps1 restart` through WMI `Win32_Process.Create`. The process is created outside the catalogue task's job object, so stopping the task cannot end it.
  - It is enabled only through `installProcessGuards`, which is the real service on Windows.
  - It requires `confirm:true` and is refused while work is running. At most one restart per minute.
- `ops/sandbox.mjs` (`npm run sandbox`):
  - runs on a live-DB copy made with the SQLite backup API;
  - uses a mock AI and copies no keys or configs;
  - uses the real media in read-only mode by default: only database-only writes pass; `--empty-media` allows all actions.
- `ops/test.mjs`: name filters and `--changed` (git, or file mtimes when git is unavailable). `ops/doctor.mjs`: CLI for the doctor.
- `.ignore` keeps search tools out of the media and archive folders.
- `tests/client-smoke.test.mjs`: client files parse, every imported module is served, every literal text key exists.

## 2026-11-12 — World audit: simulation fixes and Phase 2–3 steps

Code checkpoint `world-audit-2026-11-12-before`. Synthetic data and the mock provider only; no paid call, no live world round (the engine stays off).

- **Night belongs to its day.** Before the 06:00 morning hour it is still the previous world day (`worldDayAt`). Play clock, weekday and workday, invitations ("reggel" at 01:00 is the coming morning) and the engine's due plan use it, so a PC woken after midnight still lives last night's part instead of skipping it. Cost days stay calendar days; the stale-conversation rule keeps its calendar check.
- **Off is a pause.** Switching the engine back on continues from the current day part: the missed days are not replayed (before: up to 7 whole-day rounds at once, with their cost). `settings.paused_at` / `resumed` record the skipped span and show on the Élő világ page. Catch-up rounds for past days (engine on, PC off) still run but send no phone messages or invitations.
- **Game-master level changes are validated.** A level moves only for a participant of the event, towards another participant or someone he already knows; zero steps are dropped. Before, any two people could get a level from any event, which also made strangers count as acquainted.
- **Agents see the people they met in the world** (level without a written note) with that level, not only as names.
- **Memory recall (plan 2.1).** Talks and agent turns get the 12 memories that matter now from the last 300: recency (fading), the people present (+3), the place (+2), shared words (+1 each, up to 3); the newest three are always in. Local, no embedding, no extra call.
- **Promises and plans (plan 2.3, migration `030-world-threads`).** The summary call that already runs lists explicit promises/plans (who, text, due day ≤ 60 days) and marks listed open ones kept or dropped. Open ones enter later talk and agent prompts; one lapses a day after its due day and is brought up once. Shown in the relationship detail. Rewind undoes new ones and reopens resolved ones.
- **Running summary of long talks (plan 2.2).** From 14 lines the reply call refreshes a short `memo` every few turns (same call, a few extra output tokens); once lines leave the 20-line window the memo stands in for them.
- **Characters take the initiative (plan 3.3, first part).** A character at level ≥ 2 towards Palor may invite him to one of his own places for a coming day part (one waiting invitation each, only in rounds of the current day). Palor answers on the phone (Elfogadom / Nem érek rá); accepting makes it a date (he is there, a missed date is noticed). Either answer becomes his memory. Link table `play_invitations` (positional inserts into `play_appointments` stay valid).
- **Prompt order for the provider cache (O6).** Place, time, day part and pacing moved from the system messages to the end of the user messages; cached prompt tokens are recorded per day (`world_usage.cached_tokens`) and shown as a percentage in the cost history.
- **Rewind is complete.** Also undone: dates met or noted as missed after the save point, promises (see above); a talk that began before the save point but was saved after it is reopened. Undo restores all of it.
- **Older backups restore again.** A column missing from a backup now takes its default; before, `play_conversations.mode` (NOT NULL) made such a restore fail.
- **Lighter presence check.** Starting a talk or a group scene checks positions only instead of building the whole place view (figures, stand-in pictures).
- Smaller: a Grok call that never connected (offline, DNS, refused) is a plain failure, not a "possibly billed" one counted against the cap; relationship detail shows day-part names instead of IDs; an unset "Palor érzése" no longer displays as "ellenséges".
- Tests: `tests/world-audit.test.mjs` (8 new); one world-engine assertion moved to the user message (pacing). Full suite before the other session's tooling change: 281 of 282 (a missing translation, fixed); world/play tests 39 of 39 after. `tests/dev-tools.test.mjs` (added the same night by another session) hangs and was excluded from the last full run.

## 2026-11-12 — Developer tools, cycle 2: AI trace, slow statements, browser errors

- Every world-engine AI call goes through `createAiTrace().wrap(provider)`. Each call records provider, model, duration, time to first text, tokens, finish reason and error code.
  - Prompts and answers are never recorded.
  - Entries are kept in memory (100) and in `logs/ai-calls.log` (512 KB, rotated).
- `all/one/run` are timed. Statements of 150 ms or more are kept as SQL text only, never with the bound values.
- Browser `error` and `unhandledrejection` events are sent to `POST /api/dev/client-error`.
  - They are written to errors.log with source "client".
  - At most 30 in 10 minutes. API errors with a status are not sent.
- The deep doctor lists the 15 largest tables. `npm run perf` runs the existing performance baseline.
- The `tests/dev-tools.test.mjs` hang noted in the world-audit entry was a cleanup-order bug (EBUSY on Windows). It was fixed in cycle 1, and the file now passes in the full suite.

## 2026-11-12 — Developer tools, cycle 3: responsiveness, database diff, coverage, report

- The doctor gains a "lag" check. A 20 ms timer measures how late it fires; the doctor reports p50/p99/max since the previous check and then starts over. It warns at p99 ≥ 500 ms or max ≥ 2 s.
  - `perf_hooks.monitorEventLoopDelay` was tried first. It reported 34 ms for a 300 ms freeze on Node 26, so it is not used.
- `ops/db-diff.mjs` (`npm run dbdiff`): snapshot / diff / list. Per table it reports added, removed and changed rows (by primary key or rowid), the changed column names and sample keys.
  - Cell values are never printed.
  - Snapshots are taken with the online backup API into `%LOCALAPPDATA%\LivingUniverse\db-snapshots`; the live database is opened read-only.
- `npm run coverage`: Node's built-in coverage over `app/**` and `mcp/**`; it combines with the test name filters.
- `npm run doctor -- --report` writes one Markdown file with everything to `%LOCALAPPDATA%\LivingUniverse\diagnostics`: checks, tables, errors with stacks, slow and failed requests, AI calls, slow statements and the restart log.

## 2026-11-12 — Developer tools: review fixes

- A failed restart launch no longer blocks the next try for a minute.
- The "queries" check counts only slow statements from the last hour (startup ones no longer warn for days).
- Code freshness reads every `app/` subfolder except `public`, so a new server folder is not missed.
- Sandbox: deleting the copy retries (Windows releases the SQLite file late, which left copies behind); SIGHUP (closed window) also stops it cleanly; `removeCopy` refuses any folder not inside `sandbox`.
- Doctor CLI: `--report` on an older running program says to restart instead of "does not answer"; an HTTP error is reported as such; `--filter` is URL-encoded.
- Test runner: `ops/` changes run `ops-tools.test.mjs`; the no-git fallback also scans `ops/` and skips missing folders; an invalid `--since` is an error.
- Live findings with the new tools (2026-11-12): a one-off 21 s event-loop freeze could not be traced afterwards, so the lag check now keeps the start time of the worst freeze (`max_at`) and the doctor reports how long each of its steps took (`steps_ms`). Automatic snapshots left `-wal`/`-shm`/`.partial-*` side files after every run: the copy is now switched to a rollback journal before its integrity check, empty side files are removed, and old empty leftovers are tidied (a non-empty `-wal` is kept). Tailscale's own state no longer overwrites the check's state. PowerShell's UTF-16 restart log is decoded correctly.
- db-diff: rows are compared on shared columns only (an added column no longer marks every row changed); removed columns are reported; an unknown snapshot name gets a clear message.

## 2026-11-12 — "Új képek" intake: file names say who is in a picture

- One drop folder, `20_SHARED_MEDIA/Új képek/`. The file name (parts separated by " - ") or the sub-folder name lists existing characters joined by "+"; optional parts are a place from the location tree and a content level (`hetkoznapi` / `meztelen` / `szex`). Accents and case do not matter; names that contain " - " ("Dávid - ikea mellizmos srác") match in full or by their short form when that form is unique.
- The home task "Új képek beolvasása" previews what was read; one owner click links the people (depictions), the place tag and the content level, then moves the file by the 2026-11-11 placement rule with the journaled mover (one character → his folder, more → `Scenes/A + B`, Palor not counted). A taken name gets " (2)"; nothing is overwritten.
- Unknown, ambiguous or missing names are reported and the file stays in the folder; no character is created and nothing is guessed. Canon, approvals and figures are untouched. Each intake is logged in `new_image_intake`.
- Guide and scene list: `docs/UJ_KEPEK_UTMUTATO.md`.

## 2026-11-12 — User-experience batch: previews, compression, play on the phone, beliefs and gossip, calmer talk screen

Owner asked to work through the five user-experience items in order (NEXT_GEN_PLAN 1.1, 1.2, 4.8, 2.4–2.5, 4.1 part).

- Previews (1.1): `GET /thumb/<id>?w=320|640|1600` (`app/thumbnails.mjs`). A JPEG is made once per width with long-lived PowerShell/System.Drawing workers (no install) and kept in `<dataDir>\thumbs` (outside OneDrive); the key holds the original's size and modification time. The original is only read. Videos, originals under 96 KB and pictures the decoder cannot read are redirected to `/media/<id>`; a failed picture is not retried until restart. Grids, covers, play cards, scenes and portraits use previews; viewers, crop tools, duplicate checks and image signals keep the original.
- Compression (1.2): interface files are compressed (brotli/gzip) once per version and sent with a content ETag; a repeat visit gets 304. Prompt order for provider caching was already done in the 2026-11-12 world audit.
- Play on the phone (4.8): the mobile listener serves `/play` (same play screen) and forwards only play routes, previews/originals and world-engine decisions/levels to the desktop app (`isPlayRoute`). Same Tailscale identity, Host and Origin rules; every change needs the mobile session's CSRF token. Background/sprite/scene uploads and scans stay on the desktop (hidden on the phone). Phone layout: the talk box uses the full width and the scene tools scroll sideways.
- Beliefs and gossip (2.4, 2.5; migration 031, additive, `app/world-social.mjs`): news reaches anyone outside an event only when two people meet in a world round (one thing per direction, at most 4 per round, never intimate scenes, never to Palor); the listener gets an ordinary memory "X mesélte: …". Characters with at least 8 new memories condense them in one capped call into up to 3 subjective beliefs about known people, each resting on numbered memories; beliefs enter only that character's own talk prompt and are listed for the owner on Élő világ. A failed or timed-out reflection is not retried for the same memories. Play gossip about the same day now comes only from people at level 3 or more. Rewind and its undo cover both tables. The world engine stays off; nothing ran live.
- Talk screen (4.1, part): scene prompt, own scene picture and content marks sit behind one "⋯ Eszközök" button; the default row is photo, history, end and leave.

## 2026-11-12 — Face identity at work, game clock, the remaining audit items

- Face identity (owner: the most important area). The benchmarked local face method (`docs/VISION_ENGINE.md`) now runs in the app: `app/identity-suggest.mjs` with a child process (`identity-worker.mjs`), cache table `identity_faces` (migration 032, additive). New view **Arcazonosság**: who may be in a picture (top score ≥ 0.35 and ≥ 0.05 ahead of the next character, from the 2026-11-10 benchmark), pictures whose single face does not match the linked character but matches another, and a check of every character's approved face references (outliers, crops without exactly one face, very similar references across characters, coverage). "Igen" only links the character through the existing bulk-assign route; "Nem" is stored in `identity_feedback` and only hides that suggestion (not training data). Face only; body is not measured. Canon is never written and the auto-canon gates stay unset. First live scan (pictures without people + reference pictures): 123 pictures, 179 faces, 0 errors, 50 s.
- Game clock (owner decision D1, 2026-11-12): game time is real time plus what Palor's actions add (`app/game-clock.mjs`): a trip takes its travel minutes, each spoken line 4 minutes, "Várok" jumps to the next day part and "Alszom" to 07:00. Real time keeps running, so the world lives while nobody plays. All world and play modules read this clock; the AI cost cap keeps counting real days. Waiting asks the world engine to catch up; the engine itself stays switched off until the owner turns it on.
- Hidden attribute removed from 221 source and document files (owner-approved); the content was not touched.
- Tests for the permanent delete flow (CSRF, stale version, canon protection, success, retry after a failed unlink), the MCP reference widget's input checks and the reviewed-media retrieval validation.
- Speed: the journal remembers "no fitting picture" like a pick (warm view about 200 ms → a few ms); the media review list keeps a parsed summary per review version instead of parsing all ~1,400 reviews on every request.
- The deep doctor check runs on a worker thread with its own read-only connection, so it no longer freezes the program for 1.5 s.

## 2026-11-12 — World engine: only while the owner plays

- Owner: the world engine stays off until development is finished, except for probe runs and while he plays. New setting `while_playing` (Élő világ › "Csak amíg játszom"): with the engine off, any use of the play screen (desktop or phone) counts as playing for 20 minutes after the last request; meanwhile the world is checked every 5 minutes. A new session skips the break like switching the engine on (no catch-up of missed days). The daily cap (1.5 USD per real day) is unchanged. Switched on in the live app the same day; `enabled` stays false.

## 2026-11-12 — Face gate benchmark; suggestion threshold 0.50

- Measured on the live catalogue, read-only (numbers in `docs/VISION_ENGINE.md`). Faces of characters without a face reference were taken for a known character in 26 % of cases at the old suggestion threshold 0.35; known characters were never confused with each other in the linked set. The suggestion threshold is raised to 0.50 (lead 0.05): about 8 % of suggestions may still be wrong, which the owner's Yes/No review catches.
- Recommendation for the auto-canon gate (not locked; the owner decides): face top score ≥ 0.65 and lead ≥ 0.10 (≈ 0.4 % wrong among accepted, about 57 % of linked pictures), plus at least two agreeing face references for the character, a face of at least 80 px with detector score ≥ 0.8, and no body promotion until a body method is measured. Before locking: fix the flagged references (Namjoon, Pákozdi, Dezső–Pákozdi, Ren–Kazuto) and re-run the benchmark.

- Owner (2026-11-12): accepts the recommended auto-canon face gate (top score ≥ 0.65, lead ≥ 0.10, at least two agreeing face references, face ≥ 80 px with detector score ≥ 0.8, no body promotion). It is locked into local configuration only after the flagged references are fixed and the benchmark is re-run with the same or better result. The writer stays disabled and unbuilt until then; enabling it remains a separate owner step.
- ChatGPT saves scene pictures itself (2026-11-12): `place_play_asset` has a `picture` target with `character_ids` (1–8, Palor included when he is in it). The picture is written into `Új képek` as `Palor + Norbi - <place> - hetkoznapi - <date>-<n>.png` (Palor first, everyday by default, never overwritten); the owner's "Új képek beolvasása" click links and moves it. Non-everyday content needs the collection-origin gate for every character. A Palor + one character picture read in by the intake also counts as a shared scene (`play_inserts`, source "Új képek"). Prompt: `docs/CHATGPT_SCENES_PROMPT.md`.
- Intimate figures (2026-11-12): a third figure row, outfit `intimate`, in the `intim` subfolder: the same man waist-up with bare upper body, nothing below the waist in the frame, expressions `alap`, `mosoly`, `flortol` only. The play screen shows it for the `sex` and `after` beats (shirtless for `undress`/intimate mode, dressed otherwise) and fades it out below the waist with a CSS mask, so nothing explicit is drawn. Offered as a need only after the shirtless `alap` exists and only for characters who may reach intimacy; never canon. Shirtless figures are saved into an existing hand-made `félmeztelen` folder instead of creating a second one.

## 2026-11-12 — Figure sources out of every sorting list

- Uploaded sources of generated figures (`play_asset_sources`) were already out of "Rendezésre vár" and the Képműhely inbox, but still showed in the quick-tag location list, the content-level queue, mobile sorting, identity suggestions and the home "no character" count. All of these now skip them (`playAssetFilter`/`notPlayAssetSQL` in media-purpose.mjs); Ötletláda pictures are skipped in the quick-tag lists and the home count too. Files, IDs and links are unchanged.

## 2026-11-13 — Play: where Palor is, road and town stories, town plans, talk pictures (owner)

- Position follows the screen. A town's own node is its street: opening a town's view moves Palor onto that street (2 minutes from a building), the world map keeps him on the street of his last town, and choosing another town is a trip along the road (real road time; a short road animation). On opening the game the screen shows where he really is (a remembered view of another town is not).
- Pop-up stories (`app/play-stories.mjs`, `play-story.js`): branching A–D text stories, 8–45 blocks, at least two endings, no loops, every block reachable. Settings `road`, `kaloz`, `szekesfehervar`, `budapest`; content `everyday`/`flirt`/`sexual` (only everyday with the adult switch off); optional day parts and car/foot. A road trip may bring a road story, a walk from a home-town street into a place a town story (half as often); frequency is a Play setting (off/rare/normal/often, default normal); the least-played story comes first. Stories are loaded by the owner (Play › Settings, checked before saving, no silent overwrite) from `docs/GROK_STORIES_PROMPT.md`. Every story must be adults-only and men-only: a refused word is named, nothing is rewritten; the character policy is also applied. Story strangers are text only (no characters, profiles, canon or memories); only the run (path, ending) is kept.
- Town plan (`play-town-map.js`): a town is a drawn street map with pictogram pins placed by place kind; a building with rooms opens a list. The owner can drag the pins and save (presentation only, `play:town-layout:<id>`), and may put a picture under them: `20_SHARED_MEDIA/Játék térképek/<town>.png|jpg|webp` (skipped by the catalogue scan). Cards remain as "Kártyanézet".
- Talk pictures: a scene picture or the photo list in a talk shows only the people of the talk (and Palor), never someone else who happens to be in the room, and a picture tagged with another place is left out (this place, the place around it and untagged pictures stay).

## 2026-11-13 — Town maps only for settlements (owner)

- `list_town_places` offered every top-level place as a town, so ChatGPT drew "maps" for houses, a van and nature spots. Now only settlements with a known map position (`isSettlement`: Budapest, Székesfehérvár, Káloz, Gárdony, Sárbogárd, Balaton, M7, Pécs) are towns; the rest are `standalone_places` (eye-level pictures instead), and `save_town_map` refuses them.
- The 9 pictures saved that way (and 2 earlier versions) were moved, not deleted, to `20_SHARED_MEDIA/Játék térképek/Félretett` (log: `desktop-catalogue/logs/town-maps-set-aside-2026-11-13.json`). A kept earlier map is now named with the real local time, not the game clock.

## 2026-11-13 — Inside houses: point-and-click doors (owner)

- Houses are not drawn from above. In a room the ways out (rooms inside, next rooms of the building, back to the building, out to the street) are door markers placed where the door is drawn on the room's picture (x, y as fractions of the picture, mapped through its cover crop), or arrows at the edge in their direction (saved, else back/street lower right and the rest right, left, ahead in turn). Hidden during a talk; the "Merre mész?" list and keys 1–9 stay. Presentation only, `play:room-exits:<place>`.
- The owner drags markers in "Ajtók elhelyezése" (Eszközök); ChatGPT can place them with `get_room_exits` / `save_room_exits` when it makes eye-level room pictures (`docs/CHATGPT_ROOM_DOORS_PROMPT.md`). The town map prompt now draws houses only from the outside. `list_town_places` also gives room ids and location ids.
- Connector schemas must be plain and strict: free-form objects made ChatGPT reject the connector ("Bad Request"); `save_play_stories` takes `stories_json` (text) and `save_town_layout` a list of {place_id, x, y}.

## 2026-11-13 — Background processes: world rounds, Tailscale, restart, picture saves (owner)

- Found live: a world round sent 39 Grok calls at once and its game-master answer was cut at 1800 tokens, so the round saved no events; only 128 prompt tokens per call came from the provider cache; calls took ~18 s on grok-4.20; Tailscale had stopped (twice that day); the program ran old code.
- World rounds: character turns run at most 5 at a time (`mapLimit`; after a failure no new call starts); the game-master budget is 3000 tokens, and a cut answer keeps its complete events (`salvageEvents`); the character prompt now starts with the same rules for everyone and names the character at the end, so a round shares a cacheable prefix.
- Model per job: background rounds (characters, game master, reflection) use `world_model` (default the fast 4.1 model, prices follow it); Play talks keep `model`. Both are chosen on the Élő világ page.
- Round progress (`world:round-status`): step, characters done, a cut answer and the error are shown on the Élő világ page. As before, a round that did not finish is not marked done and is due again at the next check.
- System status also reports a stopped Tailscale and old running code; the home screen offers "Újraindítás most" (the guarded restart, with confirmation), and Play shows a notice when Tailscale is down.
- Picture saves over the connector return `timings` (download/save/total) and log saves slower than 3 s.

## 2026-11-13 — Play review: 46 improvements (owner: "all of them, in order")

- Stability: a typed line survives redraws and failed sends (it returns to the box, with a lasting "Újra" notice when Grok is down); waiting reloads the place; rewinding asks first; an open face-to-face talk continues after a page reload; a talk that could not be saved stays as a notice with "Újra"; Esc only closes the top window.
- Places: kind-coloured placeholder for missing backdrops and a "Hiányzó hátterek" list (the picture-generation needs use the same backdrop rule, `app/play/backdrops.mjs`); travel times on exits, town pins and towns (`/api/play/eta`); the clock shows hours and minutes; car/foot as a two-state switch; sleeping away from a bed asks first; waiting 15 min / 1 hour / next day part; pin tooltips list who is inside; keys 1–9 for exits, G for the group talk, 1–3 for suggested replies; search on the town view; "X veled tart" stays on the town view; map tools behind "Eszközök".
- Talk: one "Elköszönök" button with a summary card (level change, what he will remember, milestone); "Közelebb lépek" is shown disabled with its reason; the scene picture can be small (figures stay visible); "X válaszol…"; in a group the last speaker steps forward; a talk left open while browsing other screens is a small "Vissza a beszélgetéshez" pill instead of a second chat window.
- Journal folds by day (ten days at a time) and lists the pop-up stories; proposed events are only pointed to (Élő világ). Relationships: filter, shared photos load when visible, invitations pick town then place. Phone: unread contacts marked, "Üzenetek", the menu badge pulses on a new message.
- Look: one line-icon set (`play-icons.js`), one panel style, one screen transition, a loading outline, names visible on arrival. Speed: menu screens reuse the loaded world, exit backdrops are preloaded, cut-out figures are kept in the browser's Cache storage (keyed by figure version).
- A five-step guided tour on the first visit (reopen from the menu); a small AI meter against the daily cap with a notice at 90 %.

## 2026-11-13 — Play polish: backdrops, exits, top bar, town maps by ChatGPT (owner)

- A place backdrop must show the place: pictures linked to a character, shared scenes and other Play assets, and analysed pictures with people in anything but a wide shot are no longer used (live: 114 places lost a character/scene picture as backdrop; 31 keep one). They stay in the catalogue.
- Scenes: figures shrink together to fit beside the arrival panel; "Merre mész?" exits in the arrival panel (rooms inside, next rooms, back to the building, out to the town street); authoring tools behind "⋯ Eszközök"; the place details show only on hovering/tapping the title; a travel indicator; even text sizes.
- Top bar: "📍 Itt vagy", Várok and Alszom stay; journal, relationships, messages, settings, full screen and exit are in "☰ Menü"; the back button is gone (the exits replace it).
- Town maps: redrawn procedural plan (curving streets, houses, fields, parks, the Danube). Connector tools `list_town_places`, `save_town_map` (into Játék térképek, an earlier picture kept under a dated name) and `save_town_layout` (pin positions as fractions of the picture); the plan follows the picture's own proportions. Prompt: `docs/CHATGPT_TOWN_MAP_PROMPT.md`.

## 2026-11-13 — Grok saves the pop-up stories itself (owner)

- New connector tools `list_play_stories` (read-only) and `save_play_stories` (trusted mode, 1–10 stories per call). Every story goes through the same check as a pasted batch; invalid ones are returned with their errors and not saved; an existing id is never overwritten unless replace is true. The prompt (`docs/GROK_STORIES_PROMPT.md`) asks Grok to write and save all 38 in one run.

## 2026-11-13 — Scene prompt follows the conversation (owner)

- "Jelenet-prompt" during a talk now adds, without any AI call: the moment from the latest beat (talking, flirting, kissing, undressing, sex, afterwards), the light of the conversation's day part, the running summary of the talk and its last 8 lines (Hungarian, marked as context, never to be written into the image). Only Palor's and the character's own words go in. A beat beyond what the relationship stage and the reference rules allow is not used, and then neither the lines nor the summary are included.

## 2026-11-13 — TopFiu: escort/Romeo wording removed from canon (owner)

- Owner explicitly chose an in-place rewrite (an exception to canon immutability for this one text, like the rename exception): TopFiu's only canon revision (`837377a6…`) reason "TopFiu Romeo escort profilhoz feltöltött …" → "TopFiu profilhoz feltöltött …". Appearance, references, revision ID and date unchanged. Verified backup `desktop-catalogue\backups\before-topfiu-canon-reason-2026-11-13.sqlite`, journal beside it.
- The two reference pictures' notes lost the same "Romeo escort profilhoz –" prefix through the normal media edit. Provenance records (MCP change log, import provenance, reference-change payload) keep the original wording.

## 2026-11-13 — Grok text model is selectable

- Owner: the replies are "very un-Hungarian". The play/world text model was hard-coded to `grok-4-1-fast-non-reasoning` (cheapest; a legacy id, not on xAI's current list but still served). The world settings now choose among `TEXT_MODELS` (world-ai.mjs: 4.1 Fast, 4.20 non-reasoning, 4.3, 4.7) with xAI's own prices from `/v1/language-models` (2026-11-13); the prices follow the model so the daily cap stays true. One provider per model, built on first use; the switch applies from the next reply. Default unchanged until the owner picks.

## 2026-11-13 — Debugging package (owner: all 30 proposals, in order)

Goal: the faults found by hand on 2026-11-13 (connector "Bad Request" from a schema, CSP-dropped inline style, arrows in the wrong place, a cut-off world round, stopped Tailscale, the program running old code) are caught automatically. Everything here is local, read-only unless stated, and keeps metadata only (never prompts, answers, typed text or tool arguments).

- A) Automatic checks (tests): `connector-schemas` (strict lint of every connector tool; the two free-form objects ChatGPT already accepts are listed as known), `client-static` (no inline style/handler, every looked-up #id is created, every client module is on the desktop and phone allowlists, dynamic text keys exist), `api-robustness` (every one of ~180 API routes answers wrong input with a handled error and a Hungarian message; found 7 untranslated messages, now translated).
- C) Data audit (`app/data-audit.mjs`, Rendszerállapot › Adatellenőrzés): orphan records, tree/catalogue drift, contradictions. Safe repairs only with confirm:true in one transaction; canon, profiles, the location tree and media files are never changed there (findings only). First live run (read-only): 8 face embeddings of deleted pictures, 2 places with pictures not on the tree.
- D) Request ids in every answer, the request log, errors.log and 500 answers; a browser trail (`debug-trail.js`, sessionStorage only: clicks by label, views, API calls, errors) whose last 20 steps go with every browser error; AI statistics per day and model (cut-off answers, cache share, p95).
- F9 debug panel in Play (state incl. the server-side position, running requests, last answers with ids, errors, steps, layout self-check, copy, bug report).
- E) Job ledger (`app/job-ledger.mjs`): busy stretches and world rounds as jobs, stuck detection (a "running" round with nothing running can be marked interrupted, nothing else), Tailscale/gateway/tunnel sampled every 5 min with outages, cost alert (twice the usual day or round, above a minimum). New doctor checks: jobs, cost, outage.
- F) Connector: call log (`mcp/call-log.mjs`, logs/mcp-calls.log), the program version in every answer (`_meta`), an unknown tool answers "refresh the connector and open a new chat", a known but switched-off tool answers TOOL_UNAVAILABLE; Rendszerállapot › Csatlakozó shows tools, lint, clients (last tool-list refresh, old code) and the last 50 calls.
- G) "Hiba jelentése": a bundle folder (report.json + optional SQLite online-backup snapshot + OLVASS-EL.txt) in %LOCALAPPDATA%\LivingUniverse\diagnostics; replay with `npm run sandbox -- --from-report <name>` or the Hibajelentések tab (separate sandbox process, ports 4330–4339, real service only); `--seed N` makes encounters and stories repeatable; weekly report (tab, `npm run doctor -- --weekly`); `npm test -- --risk` lists affected screens and tests.
- B) Click-through in the sandbox (1024×768, 1366×768, 375×812): map → town → place → talk → line → goodbye → exits → journal → relationships → phone → F9. Found and fixed: on a phone the lasting notice covered the top bar's Térkép/town buttons (now placed under the bar's real bottom edge); the debug context showed the last opened place instead of Palor's position; the toast close button was a 20 px target on phones. The phone listener itself (mobile server) was not exercised; its allowlist is covered by the static test. `tests/play-error-states`: Grok down, empty answer, daily budget used up, missing picture.

## 2026-11-13 — Data audit findings handled (owner: "csináld mindet egymás után")

- 12 local face rows (`identity_faces`, 8 pictures no longer in the catalogue) deleted after a verified online backup: `desktop-catalogue\backups\before-orphan-faces-2026-11-13T12-22-56-343Z.sqlite` (quick_check ok). Derived data only; no media, canon or feedback touched.
- "András háza - Nappali" (1 picture) was the only catalogue place with pictures missing from the tree: added under "András háza" as a new approved canvas revision (`6cdce7cb…`) through the canvas's own save, with a reason; earlier revisions kept.
- "Beach" (31 pictures) is not a fault: the owner marked it as a type ("Balaton - Strand" type source). The audit now skips type sources (`locationTree.typeSources`). After both steps the live audit reports 0 findings.
- The phone listener test now follows every import of the phone page through the phone server (all modules and styles load, including the new debug ones).

## 2026-11-13 — Beach media belong to Balaton - Strand (owner)

- Owner: "Minden Beach taggel megjelölt média a Balaton - Strandhoz tartozzon." This replaces the earlier owner decision that Beach was only a general beach type.
- The catalogue place "Beach" (its tag was already named "Balaton - Strand") was renamed "Balaton - Strand" through the location editor; the 22 active media that had the tag but no place were assigned to it through the app's own assign (place, location role, tag). It now holds 52 active media (+1 in Removed items).
- Tree: a new approved revision (`af2406c4…`) makes that catalogue place the concrete "Balaton - Strand" under Balaton; "Kilátó" and "Kocsma" moved under it; the empty draft node with the same name is archived (kept), and its Balaton town-map pin moved to the place. The "Strand" type remains (Gárdonyi nudi place uses it).
- Backups: `backups\before-beach-to-strand-2026-11-13T12-58-31-170Z.sqlite` (quick_check ok) and `backups\location-canvas-before-beach-to-strand-…json`.
- Not changed: 2 tagged pictures whose place is "Gárdonyi nudi" (a picture has one primary place); waiting for the owner.
- Follow-up (owner): the 2 pictures belong to Gárdonyi nudi. They keep that place and its tag; the "Balaton - Strand" (former Beach) tag was removed from them, so every picture with that tag is at Balaton - Strand. Backup `backups\before-gardony-untag-2026-11-13T13-30-55-289Z.sqlite` (quick_check ok).

## 2026-11-13 — "The tunnel is not running" after every start (owner report)

- Cause: the three log-on tasks start together (catalogue 14:33:37, tunnel 14:33:38–39). The home screen checked a second after the program started, when the tunnel process did not exist yet; the answer was cached for a minute. A minute later the tunnel was connected (ok:true).
- Fix: the real program gives the gateway and the tunnel 3 minutes after its own start (`startGraceMs`). Not ready yet → `starting`, not a problem; such a result is cached only 10 s and the home screen looks again after 20 s. A refused login is never "starting". The job ledger does not record "starting" as an outage. Tests and copies have no grace (startGraceMs 0).
- Checked at the same time (copy of the live catalogue, mock AI): road stories work. A trip Székesfehérvár → Káloz brought "Vonaton az éjszakában", played to its ending, saved and listed in the journal; 40 trips with real randomness gave 10 stories (normal rate 30%), no server error. In the live program no story has run yet: since loading them Palor has not travelled between towns.

## 2026-11-13 — Pictures of the story strangers beside the story text (owner)

- Owner: a smaller picture beside the pop-up story text, showing the random stranger(s) face and body: one when Palor meets them, and a shirtless (or shirtless, trousers unbuttoned) one when the mood heats up; it must not fill the screen.
- Files only, per story block: `20_SHARED_MEDIA/Játék sztorik/<story id>/<block>.png` (meeting) and `<block>-forro.png` (heated; flirt/sexual stories only). Not catalogue media (the scan skips the folder); an earlier file of the same block and kind is kept as "(régi …)". Strangers stay one-off story figures: no characters, canon or profiles are created or changed.
- A run carries `story.pictures`; the pop-up shows a block's picture from that block on until a later block has its own (desktop: beside the text, about 12–15% of the screen; phone: above the text, at most 30% of the height). The heated picture is given and served only with the adult switch on (404 otherwise).
- Connector: `list_story_picture_needs` (stories with all blocks, what they already have) and `save_story_picture` (image, public url or media_id; adult men only, female/minor words in the prompt refused; trusted mode). Prompt for Grok: `docs/GROK_STORY_PICTURES_PROMPT.md`; with the Grok app the owner usually saves the files by hand under the names Grok gives.
- Checked in the empty-media sandbox with plain one-colour test pictures (no real media opened): 1366×768 side by side, 375×812 above the text (a 6 px overlap fixed).
- Follow-up: Grok said list_story_picture_needs does not exist after the restart and a re-authentication. The call log showed why: Grok's last tools/list was before the change (75 tools); re-authenticating does not make Grok list the tools again, and the call never reached the program. So `list_play_stories` (no arguments, already known to Grok) now also returns `picture_work`: the next 3 stories still needing pictures with all blocks, a cursor moving on with every call and wrapping around. The prompt uses it when the new tool is missing; manual saving needs no new tool. For the new tools the connector must be removed and added again in Grok.
- Follow-up (owner: pictures are made with Grok): Grok cannot hand its own picture to the connector (no file parameter, login-bound picture address; its upload attempt today sent no chunks), so the owner saves by hand. To make that easy, flat names in the one folder work too: `20_SHARED_MEDIA/Játék sztorik/<story id> - <block>.png` and `… - <block>-forro.png` (a file in the story's own subfolder wins). The prompt in `docs/GROK_STORY_PICTURES_PROMPT.md` now uses list_play_stories and the flat names.

## 2026-11-13 — Refused world events no longer appear under "Amíg távol voltál" (owner report)

- The owner saw "Palor titka kiderül" (Bálint sees Dezső's and Palor's messages on Barni's phone, Bálint → Barni +2) and asked how Barni could know. It never happened: the game master proposed it on 2026-11-09 (grok-4-1-fast, a "serious" event, so it waited for approval) and it was refused 5 minutes later. No level change, memory or knowledge was written (checked: world_level_revisions, character_memories, world_knowledge empty for it); Barni has no knowledge rows and only a "met Palor on a train" relationship.
- Cause of the confusion: the Élő világ "Amíg távol voltál" list showed every unseen event that was not a proposal, refused ones included, with their proposed level changes. Now it lists only applied and accepted events. The Play journal already left refused events out.

## 2026-11-13 — Play maps fit the window; clear way back to the map (owner)

- Owner: the town map was too small and there was no visible way back to the map; the world map was too big (could not see all of it). Both should be enjoyable in full screen.
- Both views now have one compact bar (town: "Térkép" back button with the map icon, town name, search, who-is-where and tools as drop-downs; world: search, recent places and other places as drop-downs, tools). The map below takes the rest of the window: as large as fits, never larger, keeping its proportions (`fitMaps`, re-run on resize and full-screen change). The phone keeps the sideways-panning world map.
- Measured in the sandbox (DOM only): 1920×1080 town 1394×929 (was about 896×597), world 1267×929, both fully visible; 1366×768 town 926×617, world 841×617; the back button opens the world map.

## 2026-11-13 — Talk: "Cannot set properties of null (setting 'onclick')" fixed (owner report)

- From the second line of a face-to-face talk the buttons show "Elköszönök" (#play-end) instead of "Mégse" (#play-close), but bindTalkControls set #play-close's handler unconditionally: it threw, so the send form and quick replies were left without handlers. Now guarded. Checked in the sandbox: opener, two lines, then with "Elköszönök" shown a third line is sent, no error.
- The sandbox walkthrough missed it because the Play screen catches such errors and only shows a red message. Every red message is now also an error step of the debug trail (client.js and play-mobile.js toast), so F9, bug reports and later walkthroughs see it.
- Follow-up (owner: "vizsgáld át a programot ilyen tekintetben is"): `tests/helpers/null-guards.mjs` tokenizes every browser script and marks an id as "drawn only sometimes" when its markup sits in a ${…} part, a ?: branch or an && operand; any lookup of such an id must be guarded. It found 28 more spots (talk form and quick replies, phone form and choices, car switch, group-talk key, story "replace" box, town-map save, figure prompt box, benchmark output, the phone talk's close button); all guarded (helpers setClass and submitWith in play.js). Class-selector lookups were reviewed by hand: all target always-drawn markup except the town-map pop-up's .tm-wrap, now guarded. The rule is a permanent test (client-static, with a self-check that it catches the original bug). Sandbox click-through with red messages captured: 24 studio views and all 11 Rendszerállapot tabs, Play map/list/town/cards/6 places/exits/tools, a talk with opener, 4 lines, quick reply, history, photo, goodbye; journal, relationships, phone send and choice, settings, F9: no error. (A wait during an open phone talk is refused with "Előbb fejezd be a beszélgetést." by design.)

## 2026-11-13 — Places for the living cast (owner: "Save all")

- The 38 living characters' profile text (residence, occupation, weekly routine, habits) was matched by hand to existing places only, each link with the profile sentence it came from; nothing invented. The owner approved all; 47 links were saved through the world engine's own route (POST /api/world-engine/places, owner-approved, note "Profil alapján javasolva, a tulajdonos jóváhagyta").
- Result: characters with no place at all 11 → 1 (Marek Hudák: Komárom, no fitting place); without a home 29 → 17; without work 30 → 16. Still missing (need new places, not invented): the brigade's container lodging at the Balaton, several homes (Barni, Boateng, Dezső, Solti Márk, Szabó Zoli, TopFiu, the truck drivers' towns) and workplaces (wheel factory, Fehérvár building site, Mezőföld-Trans office).
- Reported, not changed: Bastian's profile says Szeged but his flat is in Budapest; Levi works in Pécs but has the Fehérvár hospital as work; Ábel (student) has the hospital as work; András (Budapest) has the Fehérvár supermarket as a routine place.
- Follow-up (owner): the brigade's lodging is the Fehérvár Munkásszálló. Bohdan Kovalenko, Emmanuel Okonkwo-Eze, Horváth István, Kardos Jancsi and Kerem Aydın got Munkásszálló and Munkásszálló - háló as home (10 links, same route; the bedroom is what the game picks at night). Living characters without a home: 17 → 12. Profiles were not edited.
- Follow-up corrections (owner): Ábel studies and does not work: his three hospital work links were removed (he keeps home, Budapest - Egyetem and Edzőterem as routine, so on weekdays he is at the university). András's usual places are exactly the metro and the Budapest pub: Supermarket (Fehérvár) and Budapest - bolt removed, Budapest - Kocsma added. Bastian is only from Szeged and lives in Budapest: his Szellemprofil "residence" was updated through a proposal accepted at once ("Szegedi származású; Budapesten él (Bastian lakása, erkéllyel)", kind fact, source the owner); his place links were already right. His occupation and routine fields still describe a Szeged bike shop, the Partfürdő and the Tisza; left unchanged, waiting for the owner.
- Profiles brought in line (owner: "módosítsd a profiljukat is"), proposal + accept through the app, sources noted: Bastian's occupation and weekly routine lost only their Szeged place names (Kárász utca, Partfürdő, Tisza, Fehér-tó); nothing Budapest-specific was invented in their place. András's weekly routine gained "Szokásos helyei a metró és a budapesti kocsma." Ábel's profile mentions no work at all (checked), so it was left as it is.
- Brigade commute (owner): every weekday morning Sanyi (Lakatos Sándor) and Márkó drive the white van from Káloz to Fehérvár, pick up the others at the Munkásszálló and go together to the current building site (e.g. the Balaton). Saved in the weekly routine of all seven (proposal + accept, source the owner); the five crew members' residence and evening routine now say the Fehérvár Munkásszálló instead of "konténer / szállás". Márkó got the white van as an "other" place like Sanyi. The schedule rule itself is unchanged (weekday morning = work place); the commute reaches the world through the profile text the AI reads. Kerem's "Este cigi a parton" was left as it is.
- Dezső (owner, marked WIP): lives in Érd. His Szellemprofil residence is now "Érden lakik (munkaváltozat, WIP), a feleségével és a gyerekével közös lakásban." (kind fact, source the owner with WIP). There is no Érd place in the tree, so he still has no home place in the world; nothing was created.

## 2026-11-14 — Grok may read creator-only profile values (owner)

- Grok reported that only Kelemen Vince, Zsombor and Barni had approved Szellemprofil fields and that 60 characters waited for approval. Checked: no proposal was pending and all 60 profiles have approved fields; 1890 of 1911 approved values are creator-only, and the Grok gateway showed only the 21 public ones (exactly those three characters).
- Owner: "Let Grok read them". The gateway no longer hard-codes allowAdminNotes:false: it follows "allow_admin_notes": true in the local grok-gateway.json (set; a backup copy of the file was kept next to it). Grok still has to ask with include_admin_notes:true; private values never enter character prompts automatically (unchanged). Takes effect after the gateway restarts.

## 2026-11-14 — Szereplőgyár: a new character from one form (owner)

- Owner: tired of the many separate steps; wants to write a new character somewhere, attach a few pictures, and have Grok write the whole profile (sexual details included) and ChatGPT make an avatar series and a gallery, without API credits, checked by the program instead of Claude. Desktop and tablet only (no phone UI).
- `app/character-orders.mjs` + Szereplőgyár page (`character-factory.js`, menu under Karakterek): name, description, 1–12 pictures, wanted steps. The character is created with his folder (male by default; female/under-18 words refused regardless of the policy file); the pictures go into the folder and are linked to him (source pictures for figures, never canon).
- Profile (Grok): `list_character_orders` (new tool) → existing `propose_ghost_profile`; for an order character the proposal is accepted at once (owner authorization, actor "szereplogyar-auto") and checked: every template field except birth date and provenance must hold real text; gaps go back in the answer.
- Avatars (ChatGPT): existing figure jobs, 7 expressions × dressed/shirtless; each placed figure is checked with the local face analyser (shared InsightFace worker) against the source pictures; mismatches are listed for redoing. Gallery: `save_order_picture` (new tool, file parameter) checks the face before saving; a match goes into "<folder>/Galéria" with its content level, a mismatch is not kept; refusals are recorded. FACE_PASS 0.45 is provisional and separate from the auto-canon gates; without the local models the check reports "not checked".
- Status on the Szereplőgyár page and a line on the profile. Standing prompts: docs/SZEREPLOGYAR.md (also copyable on the page). Sandbox-checked (plain test pictures): form, create, cards, profile line at 1366×768 and 768×1024, no error. Found and fixed while checking: a wiring slip turned {$,$$} into {$,$} (String.replace "$$"); the duplicated-$ test now covers every script.
- Needs a restart, a ChatGPT connector refresh and re-adding the Grok connector (two new tools).
- Owner (same day): gallery pictures follow the 2026-11-12 "Új képek" naming rule instead of `galeria-<n>`: "<name> - <place> - <label> - hetkoznapi|meztelen|szex - <date>-<n>.<ext>", as the connector's target picture does. `save_order_picture` takes optional `location_id` (location tree) and `label` (≤ 40 letters/digits, not a character name or content word). Figures keep expression names. No existing file is renamed.
- Owner (same day): the attached source pictures follow the same rule, "<name> - forrás - <content word> - <date>-<n>.<ext>", in his own folder; the owner picks their content on the form (default everyday), which also sets their play content level. Orders now record their source pictures in `character_order_sources` (additive table); orders made before keep finding theirs by the old `forras-<n>` name.
- Owner (same day): the content mark (hétköznapi / félmeztelen / intim → non_intimate / nudity / sexual_activity, file words hetkoznapi / meztelen / szex) is chosen per attached picture and per gallery scene. The gallery is two ticked sets from the Új képek scene list (`GALLERY_SCENES`): base set alone (7) and shared set with Palor (5); `save_order_picture` takes `scene`, content and label come from the scene; shared pictures link Palor too and are named "Palor + <name> - …". ChatGPT is told to work out who he is from the description, profile and picture notes and to adapt each scene, replacing an idea that does not fit him with another of the same purpose (a humanoid monster takes no selfie); the program itself does not interpret the text. Shared sets need Palor in the world. The free count (`gallery_count`) remains for older orders and API callers.
- Owner (same day): the Szereplőgyár texts say "adult males" instead of "adult men" (Grok prompt, order instructions, save_order_picture, figure prompt), and say that a non-human or fantasy male is drawn and described as what he is, never turned into a human (the 2026-11-14 "hím" rule). The male/adult checks themselves are unchanged. Then (owner: "switch them all") every other prompt and prompt document too: scene and figure prompts, generation playbook, idea box, story and story-picture tools, and the ChatGPT/Grok prompt docs; the general picture rules add that a non-human or fantasy male is shown as what he is, never turned into a human.
- Owner (same day): Grok said it would "continue with the avatars", because `list_character_orders` gave every assistant all three parts and both prompts said "work through every open order". The tool now takes `for: "grok" | "chatgpt"`: Grok gets only orders with an unfinished profile and only the profile instructions (plus an explicit "avatars and gallery are ChatGPT's"); ChatGPT gets only avatars and gallery with `profile_state` (it waits while the profile is not done). Both copyable prompts pass their `for` and say whose part is whose. Without `for` the full list comes with a who-does-what note. Instruction-level only: the tools cannot tell which assistant calls them.
- Review fix (same day): the Szereplőgyár gallery skipped the collection-origin gate that every other placement path applies. Now a non-everyday picture is saved only when `intimateAllowed` holds for him (and for Palor in a shared scene); such an open scene shows as "blocked", is never made, and does not hold the order open. Older count orders get the same check on save.
- The avatar series now includes the intimate row (alap, mosoly, flortol; 17 figures in all). Its prompt now states that no clothing is visible (no waistband, belt or trousers); the frame ends just below the navel and the game fades it there.

## 2026-11-16 — Szereplőgyár life moments for existing characters (owner)

- New order kinds on the same tools (no connector refresh): `life` (owner picks characters or "everyone"; sets: 5 daily scenes from weekly_routine/habits/occupation/residence, 3–5 Palor scenes, 6 shirtless scenes on a couch, a hike, in bed, working out, in the yard, doing physical work) and `palor_event` (automatic: one picture per new approved story event that both he and Palor take part in; checked whenever the order list is read; events present at the first start are marked as seen, not ordered).
- A relationship with Palor counts only when recorded: a `relationships` note or an approved shared story event. Without one there are no Palor scenes and the shirtless set is all solo; nothing is invented. With one, the Palor scenes follow the recorded notes and events, and three shirtless scenes are shared.
- Scene definitions are stored per order (`def`), so ChatGPT gets purpose, idea and content per scene; files follow the Új képek rule (`Palor + <name> - kanapén - meztelen - …`). Face check uses his approved canon references (none → unchecked). A character without his own folder gets one through `createCharacterWithFolder` on the first save. One open life order per character. Grok's `for:"grok"` view leaves these out.
- Owner (same day): the collection-origin gate (`intimateAllowed`, added in the 2026-11-14 review fix) is removed from the Szereplőgyár entirely (new-character gallery, life moments, Palor events): the owner checks origins himself, and the content level he picks per picture or scene is what is made. No "blocked" scenes. The gate stays in the other placement paths (place_play_asset scenes and pictures, scene suggestions).

## 2026-11-14 — "Hím" and male anatomy count as male (owner)

- Owner: whatever the wording, a being that is male (hím) with a penis and testicles meets the program's rules. `genderClass` now treats "hím", "hímnemű" and gender text mentioning penis/testicles (Hungarian or English) as non-female, and in a gender value these markers win over female words ("hím, nőies vonásokkal" passes). The opening-sentence check of a life story keeps the old order, so mentioning a man there does not clear a woman. The browser profile editor applies the same rule (it used to refuse "hím"); "Hím" is an option on the character-creation forms (desktop, phone list) and accepted by the phone server. Policy message and AGENTS.md updated. Female characters stay refused.

## 2026-11-14 — Travel modes, entry rooms, passages, Káloz countryside, map/background orders (owner)

- Play area: the world map has no bar above it (search behind a 🔍 button; list view, recent places, category cards, explanation removed). Map 1500×880; desktop shows it whole, ≤1100 px fills the width and scrolls. "Képek beolvasása" (reads Helyszín hátterek, Szereplő-alakok and shared scene folders) and "Hiányzó hátterek" moved to Alkotói stúdió › Helyszínek. In a place, the "Merre mész?" list is gone: ways out are door markers/arrows on the picture only (keys 1–9 still work); the tools panel lies above the arrival box; no box behind a figure on hover.
- Between towns a window asks: bicycle (16 km/h), car (80 km/h) or a direct train. Lines after MÁV's real network (web search 2026-11-14): 30a Budapest–Gárdony–Székesfehérvár–Balaton; 40 Budapest–Sárbogárd–Pécs (the only train to Pécs); 45 Székesfehérvár–Sárbogárd. Káloz has no station. Happenings and stories follow the mode: train/station stories (transport `train` or train words) only on a train, bicycle easy to stop (more happenings), car hard to stop (fewer). Story `transport` accepts bike and train.
- Place tree (new approved revision by `ops/restructure-places-2026-11-14.mjs`, backups + journal in data\backups): Káloz határa › Tó › Tópart and › Erdei parkoló › Erdő › Mountain › Kiránduló hely; Max/Laci háza → Budapest; Közlekedés és mozgó helyszínek → "Közlekedési eszközök" (not a map category); new "Átjárók" with the shared stairwell; emptied categories and the unidentified hospital archived; 18 new place tags (living rooms / common rooms, Budapest - Kórház › Radiológia). Ács Bálint's work links moved from the Székesfehérvár hospital to Budapest radiology (owner statement).
- Entry rooms: a home is entered in its Nappali (Nagyszoba counts), hostel/dormitory in Közösségi tér, the lake at Tópart; other rooms lead back to it. Passages (town street "Utca"/"street", stairwells) are walked through with a short picture moment, never pins or exits; their pictures belong to the whole town. Káloz határa is a region with its own map; countryside legs make the mountain a long hike.
- ChatGPT orders (`list_play_orders`, also announced by `list_character_orders` for ChatGPT): map, background (Háttérgyár: every way out visible, then doors saved) and door orders, computed from what is missing; close by themselves. Káloz, Káloz határa and Budapest are marked for redrawing (`play:map-redo`, cleared by save_town_map). Prompt: docs/CHATGPT_RENDELESEK.md.

## 2026-11-14 — Grok shares the background work (owner)

- Owner: Grok also makes place backgrounds, to share the work. `list_play_orders` takes `for: "grok" | "chatgpt"`: Grok gets the backgrounds and doors of the Káloz area (Káloz határa too), Székesfehérvár, Sárbogárd, Gárdony and Pécs; ChatGPT all maps and the other places (Budapest, M7, Balaton, travel places). On the live data this is 76 backgrounds + 9 door orders for Grok, 9 maps + 52 backgrounds + 19 door orders for ChatGPT. Grok cannot hand pictures to the connector, so each background order carries `save_folder` (the watched "Helyszín hátterek\<location>" folder); the owner saves the picture there, the scan reads it, and the place turns into a door order Grok finishes with `save_room_exits`. `list_character_orders` tells each assistant about its own play orders. Gemini has no connector: it can only be used by hand (copy the prompt, save the picture). Prompts: docs/CHATGPT_RENDELESEK.md.

## 2026-11-14 — Cars as vehicles, trip pictures, roadside stops (owner)

- Plan items B3, B5, B6 (docs/JATEK_TERV_2026-11-14.md). Car places ("Sanyi autója", "… furgonja") are vehicles, not rooms: no door marker or arrow (client and server `neighbours`), no town pin, no search hit. They stay in the tree with their pictures and events.
- Ride: when the owner of a car place (`vehicleOwner`) is at Palor's place, or at the place he just left for the street, the travel window between towns offers "<name> autójával" (car, same minutes). The server checks `ride_with` (409, translated, otherwise); the driver comes along as an accepted appointment at the destination for this day part (not to a town street without a location: there he drops Palor off). Palor's own car stays parked. `trip.ride_with` says who drove. Inside Káloz everyone walks, so no ride there.
- Trip pictures (`trip.scenes`): train → "Vasútállomás", then "Vonat"; a friend's car → that car place; car → "Benzinkút" only when the road happening was a fuel stop; bike → none. Time-of-day shot first (same rule as a place backdrop). Shown one after another after the road animation, the happening with the last one.
- Roadside stop: a car trip between towns without a story offers "Megállsz?" with chance 0.25 (not while stories are switched off). Stopping calls `POST /api/play/roadside` with the trip's token, which forces a car road story (`stories.pick({force:true})`; no story fitting → "nobody was there anymore"); once per trip (second call 409).
- Also fixed: the road animation's map variable hid the train line name in its caption.

## 2026-11-14 — Play speed: trip delta, entry-room index, positions cache (C1–C3)

- C1: `POST /api/play/travel` also returns `state` {node_id, clock, previous_id, recent, people:[{id,location_id}], items, unread_messages, open_conversation}. The client merges it and renders with `reuse` (no `/api/play` after a step). Full reload stays for the first open, wait/sleep, rewind, talk end, item changes, a missing delta or a changed cast. Nodes' `follows` (a character's car) is not in the delta; the client does not read it.
- C2: `originIndex(nodes)` (place-network) builds parent → entry room in one pass, memoised per loaded tree array; `originChild`/`arrivalOf` take it as an optional last argument with identical answers.
- C3: `positions()` is cached under (world day, day part, `total_changes()`, `PRAGMA data_version`, autonomous cast ids). Any write on the connection (including UPDATEs such as rewind or answering an invitation) or by another connection recomputes; another day part never reuses it. Measured before/after: docs/PERF_BASELINE.md.

## 2026-11-14 — Background packages (one ZIP with place folders)

- Owner request: generated backgrounds arrive as ONE ZIP with a folder system and file names; the program puts every picture in its place. `POST /api/backgrounds/zip` takes the raw ZIP (Content-Type application/zip, name in `X-LU-Filename`, at most 300 MB). Studio: Alkotói stúdió › Helyszínek › "Háttércsomag (ZIP) betöltése".
- `app/background-zip.mjs`: minimal ZIP reader (stored + deflate, central directory, CRC checked, UTF-8 flag, Info-ZIP Unicode path, CP437 fallback). ZIP64, encrypted entries, other methods, absolute paths and `..` are refused; `__MACOSX` and dot files ignored. Nothing is extracted by entry path.
- Place matching (`placeIndex`/`matchPlace`) uses the picture's immediate folder: exact catalogue folder name first, then accent/case/dash-insensitive equality with the catalogue name, the tree short name or the tree path joined by " - " (with or without the town). No match or several: no guess; the picture is copied to `30_IMPORTS/Háttércsomagok/<date time> - <zip name>/<original path>` (root `Háttércsomagok` when the root is not organized) and listed as unmatched with up to 3 near candidates.
- Placing: matched PNG/JPEG (decoded with `validateMedia`) is written into the place's watched folder with `wx` (" (2)", " (3)"… on a clash; identical bytes in that folder = duplicate) and registered directly as a location background (same record as the folder scan, note "Forrás: háttércsomag"). WebP is set aside and reported as refused (backgrounds are PNG/JPEG only). A JSON journal per import goes to `<data>/backups/background-zip-*.json` (every entry with target/unmatched/refused and sha256).
- Orders: every background order has `zip_path` "<catalogue name folder>/<slug>-nappal.png" next to `save_folder`; `how.background` and `how.background_grok` say to deliver one ZIP with exactly these paths if the assistant can, otherwise per picture as before. No claim that Grok can make ZIPs.
- The folder scan also reports `misnamed_folders` (folders under Helyszín hátterek that only tolerantly match a place); they are shown, never moved.

## 2026-11-14 — Doors placed on the new Grok backgrounds (owner)

- Owner asked Claude to mark the doors on the Grok-made backgrounds. 87 places whose current backdrop is one of today's Grok pictures were looked at one by one; every way out got a position on the drawn door, stairs, gate, doorway or path, or an edge direction where the picture shows none. Saved through `POST /api/play/room-exits/<place>` (merge; presentation only). The earlier exit settings were backed up first (`backups\room-exits-before-doors-*.json`). `list_play_orders` takes `offset` for long lists. AI cost check: the recorded cost was correct (world calls are priced at the cheap world model); the prompt-cache rework was skipped as not worth it at about 1 USD a week.

## 2026-11-15 — More of the Szellemprofil in the game (owner: "work in order")

- `app/profile-prompt.mjs` now builds the profile text for every game prompt (moved out of world-engine.mjs). The 2026-11-09 boundary is unchanged: a character's own `creator` values go only into his own prompts and the game master's.
- Meta field `origin` (technical provenance) never enters a prompt, intimate scenes included.
- Known scales (Big Five, motivation, communication, mood, memory) are sent with a short behaviour phrase at the ends (≤30 % / ≥70 % of the scale); middle values and owner-added scales stay plain numbers. Null stays unknown, 0 is a value.
- Per use: `talk` (1:1 with Palor) gets every non-explicit field, as before; `agent` (world-engine intention) leaves out relationship-specific speech, attraction, sexuality text and the memory fields; `group` (several people in one prompt) keeps identity, look, personality, speech and the communication scales, clipped to 300 characters a field.
- A text field never filled falls back to its older profile text (`source`: biography, personality, appearance, speech_style, sexuality), as the profile overview already does; an accepted empty value is not refilled.
- Mechanics: memory recall uses "Érzelmi emlékek tartóssága" (recency fade 4–12 memories instead of 8) and "Sérelmek megőrzése" (memories of hurts get up to +4). Unknown values keep the earlier behaviour. The game master also sees each character's fears next to goals and conflicts.
- Not changed: the three-rises-a-day cap (owner decision 2026-11-11) does not follow mood reactivity; weekly routine waits for plan item 3.2 (schedules).

## 2026-11-15 — Characters without goals or routine can be met in Play (owner)

- `meetable()` (world-engine internals): the acting cast plus every active character with a Szellemprofil record or older profile text (biography, personality, speech style; the default "Nem: férfi." line alone does not count). Palor and groups are excluded. Cached until any database write.
- Play (presence, talk, group scenes, phone `can_talk`, relationships, readiness, figures/sprites, image workshop, scene assets) uses `meetable()`. World rounds still use only characters with goals or a routine: the others get no agent turn and no cost, they stand at their linked places by time of day (same position rule as before).
- "Javaslat a profilokból" (Élő világ › places) now also covers meetable characters. On 2026-11-15, 21 characters became meetable (all with a Szellemprofil but no routine); none had a linked place yet, so they appear only once places are linked. The 13 characters with no profile at all stay out.

## 2026-11-15 — Plan: profiled characters into the world (owner decisions D1–D3)

- Plan: docs/PROFIL_TERV_2026-11-15.md (22 characters with a Szellemprofil but no routine).
- D1: where the existing text is silent, Claude may draft goals, routine, speech, habits, fears and conflicts as `hypothesis` proposals for the owner's review. This lifts the 2026-11-09 "never invent goals, routines" rule for these reviewed drafts only; nothing is accepted automatically.
- D2: places named in profiles but missing from the tree are listed for the owner, not created.
- D3: relationship proposals may come from the profile texts and from shared homes/workplaces (neighbours, coworkers); all are proposals for review.
- Steps 1–2 done (2026-11-15): backup `backups/universe-before-profile-fill-2026-11-15T09-06-16-688Z.sqlite` (integrity ok) and code checkpoint `before-profile-fill`. `ops/profile-fill-2026-11-15.mjs` posted one proposal per character through the app's proposal API (validation and character policy passed for all 22): speech, goals, weekly_routine, habits, fears, conflicts for 21 characters, plus residence (Gábor, Jessi, Kristóf, Ricsi) and occupation (Ghor-Ka, Zzap); Zsombor only weekly_routine. `kind: hypothesis`, visibility `creator`, every text marked "[Új javaslat]". Routines name only places that exist in the tree; missing ones are written as "(a fában nincs …)". Already filled fields were skipped (Gyuszi's residence). Nothing accepted; drafts and journal are in `backups/profile-fill-*-2026-11-15T09-09-53-950Z.json`.
- Step 3 done (2026-11-15, after the owner accepted all 22 proposals; backup `universe-before-profile-fill-2026-11-15T09-47-00-540Z.sqlite`): the keyword suggester ("Javaslat a profilokból") was run once and added 81 links that were too broad (other-city hospital rooms, a gym for the orc Ghor-Ka, 25 characters outside the plan). `ops/profile-places-2026-11-15.mjs` removed exactly that run (the app stamps world_places with its game clock, 2026-11-17T09:55:06) and linked the 22 to the tree places named in their accepted routines: 85 new links (source `suggested`, note "Profil-rutin alapján", editable); Zsombor's two already existed. Journal `backups/profile-places-journal-2026-11-15T09-48-36-122Z.json`. Missing homes and places are listed in docs/PROFIL_TERV_2026-11-15.md; nothing was created in the tree.
- Owner (2026-11-15): "Jessi Jonas-sal él, legyen neki külön szobája Jonas házában. Gyuszinak csinálj egy házat Kálozon, add fel a rendelést a chatgpt-nek a helyszínek háttereit és nyilait illetően." `ops/homes-jessi-gyuszi-2026-11-15.mjs` (backups of tree and database first): new approved tree revision with "Jonas háza - Jessi szobája" (under Jonas háza), "Gyuszi háza" (under Káloz) and its entry room "Gyuszi háza - Nappali", each with a catalogue location; home links Jessi → Jonas háza (the night rule picks the room with his name) and Gyuszi → Gyuszi háza (source creator). Their profiles' residence (kind fact, the owner's words as source) and routine were updated through the proposal + decision API (version 6 each).
- Order split override: `play:order-worker` {tree place id: "chatgpt"|"grok"} wins over the town split in play orders. The three new places are ChatGPT's (backgrounds with every way out drawn, then doors/arrows). The Káloz map gets the new house pin through the usual ChatGPT map order. Takes effect after the program restarts.
- Owner (2026-11-15): "Raul egy budapesti szállodában lakik az utazása alatt, ahogy Hyunjin is. De amúgy nem kell mindenkinek megjelennie éjszaka. Palor nem ismeri őket annyira, hogy tudja, hol laknak." Raul's residence (kind fact) and routine now say a Budapest hotel (version 4); no hotel place was created. Hyunjin has no Szellemprofil, so nothing was written for him (a profile is not created from a remark); the fact is kept in docs/PROFIL_TERV_2026-11-15.md for when he gets one. Characters without a home place stay off the map at night by design; missing homes are not to be filled automatically.
- Renames (owner, 2026-11-15): the two unnamed figures got names (the goblin from the goblin pool in app/character-names.mjs, Zzap being taken), and names that match real people or a film character were replaced with other fictional names from the same culture. The owner chose those names by chance association. Complete renames through the app (`ops/rename-batch-2026-11-15.mjs`, each backed up and journaled by the app): Metro kopasz srác → Szilárd, Goblin harcos → Grix, Hyunjin → Doyoon, Jinu → Gunwoo, Mingi → Hajun, Namjoon → Wonjae, Seo Kang Joon → Moon Ihan, Soobin → Jiwan. IDs, media and links kept; folders moved under 10_CHARACTERS; the two catalogue locations named "Hyunjin" were renamed with him (explicitly confirmed). Read-only check: no old name in names, texts, locations or media paths. Earlier entries in this file keep the old names as history. The connection dropped once during Moon Ihan; the app finished it (verified).
- Second batch (owner, 2026-11-15 "Igen, írd meg"): the 13 characters that had no profile (Csanád, Dávid, Grix, Doyoon, Gunwoo, Matyi, Szilárd, Hajun, Máté, Wonjae, Moon Ihan, Jiwan, Tóni) got one proposal each through the same script and API (backup `universe-before-profile-fill-2026-11-15T10-42-31-377Z.sqlite`, journal `profile-fill-journal-2026-11-15T10-45-18-290Z.json`): gender, identity, occupation, residence, personality, speech, orientation, attraction, presented self, goals, weekly routine, habits, fears, conflicts (Szilárd also a short look: bald, from his former name). Known facts are marked [Kánon] (IKEA with their partners for Dávid and Máté, written without inventing the partner; Moon Ihan the actor filming in Palor's city; Doyoon's hotel; Tóni's flat; Grix the goblin warrior); everything else is [Új javaslat] for review (D1). No appearance was invented (no pictures were viewed); scales and the explicit fields are left empty. Nothing accepted. Grix's race was corrected from human to goblin through the character edit route (other fields sent back unchanged).
- Owner corrections to the second batch (2026-11-15): Doyoon is a businessman on a business trip from abroad to the Budapest trucking company, speaks no Hungarian; his marketing assistant speaks some broken Hungarian but prefers English; Wonjae is a K-pop star (his pictures were made on a stadium stage); the other Korean characters are students or settling guest workers; each knows Hungarian as his life story allows. Language rule for these characters: only the words the character says are in his language (English, or broken Hungarian); description and narration stay Hungarian. The assistant found in the catalogue is Valentin (Spanish marketer who came with his boss on business; no other character fits). Claude's six superseded pending drafts were rejected and replaced (journal `profile-fill-journal-2026-11-15T11-00-53-057Z.json`): Doyoon (Korean logistics director, hotel, "Budapest - Kamionos cég", English only), Wonjae (fictional boy-band singer on tour, Budapest stadium, two memorised Hungarian lines), Gunwoo (exchange student, a few words), Hajun (guest worker at a Korean-owned plant near Székesfehérvár, Munkásszálló, broken but working Hungarian), Jiwan (medical student in Pécs, English programme, fluent with an accent), Moon Ihan (actor kept from his relationship note, English only). Valentin's accepted profile got a pending proposal (identity, occupation, speech, routine: Doyoon's assistant). Csanád and Matyi unchanged. Nothing accepted.
- Owner (2026-11-15): Jiwan studies in Budapest, not Pécs ("Pécs még elég kiforratlan helyszín"); his pending draft was replaced (medical student at "Budapest - Egyetem", practice at "Budapest - Kórház", dormitory). A rough Pécs roadmap for any AI is being written in a separate pinned session (docs/PECS_TERV.md).
- Lesson: the keyword suggester's rules (any "edz" → gym, "kórház" → every hospital room, "székesfehérvár" → every "Székesfehérvár - …" place) are too coarse for a bulk run; prefer routine-based links.
- Found while drafting: Zsombor's residence says a small university town's rented flat, while the tree has "Budapest - Kollégium - Zsombor szobája"; his routine uses the tree. The owner decides which is right.

## 2026-11-15: Conversation log, shared past and conversation MCP tools

- Owner: "szeretném, ha gazdagabb legyenek ezek a mezők, és minden résztvevő profilján megjelenjen az infó", and later "csinálhatsz is új MCP eszközt, ha az hosszú távon kifizetődőbb. az adatvédelemmel ne foglalkozz, azt elintézem én".
- Single source: a play conversation (`play_conversations` + `play_lines`, summary in `summary_json`) stays the only record of a talk. `app/talk-history.mjs` is one read model over talks and world-engine events, used by the profile's events tab and the MCP catalogue. Nothing is copied into story events automatically.
- Save-point summary (same call, no new paid call; solo 650 → 1200 tokens, group 600 → 800): adds `shared_history` (≤ 6 sentences, the character's running shared past with Palor, grown from the previous version; an empty answer keeps the old one), `tags` (≤ 5, lower case), `importance` 1–5, `learned` and `mood` (both sides), and mentioned people/places. Mentions resolve only to existing records by name; an ambiguous or unknown name abstains; nothing is created.
- Reply prompt: "KÖZÖS MÚLTATOK PALORRAL" (the newest shared history) and "KORÁBBI BESZÉLGETÉSEITEK" (up to 3 talks before the last one, group scenes too). The shared history lives in the talk's own summary, so a rewound talk takes its version back.
- Profile events tab: "Beszélgetések és világesemények" lists talks for every participant (Palor sees all), talks where the character was only mentioned (marked, not part of his knowledge), and world-engine events; lines load on opening. "Felvétel történeteseménynek" opens the event editor prefilled; saving makes a proposal; source `Living Universe játék` / `play-conversation:<id>` prevents a second copy and links back.
- MCP: new read-only tools `list_conversations` and `get_conversation` (18 read-only tools; the connector needs one refresh). `perspective_character_id` keeps what that character took part in.
## 2026-11-15 — Budapest hotel with the guests' suites; weekly schedules in Play (owner)

- Owner: "Kérlek generálj egy Budapesti szállodát minden olyan Karakter lakosztályával akit érint ez a szálloda. Add le a chatgpt-nek a szükséges rendeléseket. Tedd ezeket a karaktereket láthatóvá a heti illetve napirendjük szerint."
- Guests (profile says they live in a Budapest hotel while travelling): Raul, Doyoon, Wonjae. Valentin keeps his own flat ("Valentin lakása", accepted routine).
- `ops/budapest-hotel-2026-11-15.mjs` (tree + database backed up, journal `backups/hotel-journal-2026-11-15T14-50-52-940Z.txt`): new approved tree revision 93c7a16c: "Budapest - Hotel" under Budapest with "Recepció" (entry room), "Étterem" and one suite per guest ("<név> lakosztály" with Nappali = entry, Hálószoba, Fürdőszoba). Doyoon's two older catalogue rooms were reused, not duplicated. Home links (source creator): each guest's suite living room and bedroom.
- "Recepció" is now an entry-room name (place-network ORIGIN).
- Plan 3.2, first step: `world:schedule:<character id>` = {entries:[{days 0–6 (0 = Sunday), slot, location_id, months?}]}. Play positions use it after accepted appointments and world events, before the old linked-place rule; first match wins. Schedules for the three guests drafted by Claude from their routines (Doyoon's routine is still a pending draft; Wonjae's concert days are a guess: Fri/Sat evenings), editable; summer weekends Raul goes to Balaton - Strand. Profiles were not changed; their "(a fában nincs)" hotel notes are now outdated.
- ChatGPT orders: Budapest is ChatGPT's town, so the hotel's backgrounds and doors and the Budapest map pin open as play orders by themselves (list_play_orders {for:"chatgpt"}). Code changes take effect after the program restarts. Sandbox check (Tuesday afternoon game time): Doyoon at Kamionos cég, Raul at Városliget, Wonjae at Stadion - Backstage. 387 tests pass.
- Owner (2026-11-15): "az élő világban az alak-promptot írd át a chatgpt részére. Chatgpt csinálja az alakpromtokat". Élő világ "📋 Alak-prompt" now shows a pasteable ChatGPT order (figure-prompts `chatgptFigureOrder`): the character's missing figures per row (dressed, shirtless, intimate = alap/mosoly/flortol), each made through start_generation_job {target:"figure"} → native generation → finish_generation_job with the picture attached; refusals recorded, never reworded; six pictures per answer, then "tovább". The Grok-style manual prompt stays folded under "Kézi prompt". "Minden hiányzó alak" copies one ChatGPT order for every character that is ready and lists the blocked ones (no usable references). `/api/sprites/missing` and the MCP figure overview gain a `chatgpt_order` field (output only, no new tool or parameter).

## 2026-11-16 — V3: one home task card per queue; honest progress

- The home page combines the old summary tiles and task buttons. Each queue shows its remaining count once, with its description, progress and action together. Empty location/inbox queues show 100% and a disabled Kész action; pending queues never say 100%.
- Progress uses the unrounded completed/total ratio through CSSOM, capped visually at the track width minus 4 px while anything remains. Queues without a known total show no invented completion percentage. Hungarian labels remain in i18n.js; no catalogue/canon or media changes.
- T0: ops/ui-shots.mjs / npm run shots uses the existing playwright-core runtime and installed Edge, on the 4327 sandbox only. No installation, upload or paid call. --home-only captures the two V3 views. Full capture writes 14 images (the seven specified views at both sizes; the task's stated 12 is inconsistent with that list) outside OneDrive. It blocks mutating API calls except the existing sandbox-only quick-tag sync; Play maps are rendered from read-only data without travel or time actions. The report measures the incomplete bars' >=4 px gap.
- Validation: client checks passed (12 tests); home-progress regression tests passed (3; 32/6400 remaining, empty queues/catalogue, inconsistent totals). npm test -- --changed passed 389 tests from the 132 pre-existing test files; the new regression file passed separately. Before/after home screenshots at 1366x800 and 375x812; full T0 run passed.

## 2026-11-16 — T0: verified sandbox and read-only screenshot run

- The screenshot runner now requires the sandbox-only /api/dev/sandbox-status marker before using an existing 4327 listener; an occupied unverified port is refused. The real service does not expose this marker.
- Browser requests are restricted to GET/HEAD on the sandbox origin. The automatic home quick-tag sync receives a synthetic completed:0 response without reaching the server. Other writes and outside requests are blocked. No package was installed: the existing playwright-core runtime launches installed Edge.
- Owned sandbox children receive an IPC shutdown message, allowing database closure and sandbox-copy cleanup on Windows. A screenshot run never stops a sandbox it did not start. Startup failures/timeouts are explicit. Profile rendering and the home render finish before captures and read-only Play map rendering, preventing asynchronous render races.
- Cold-start npm run shots succeeded: all seven requested views at both sizes (14 PNGs; the written acceptance count of 12 conflicts with the seven-view list). The owned catalogue copy was removed after completion. Tests cover request boundaries and the sandbox marker.
- Final validation: npm test -- --changed passed all 394 tests. A second cold-start capture produced 14 PNGs and report.json; both profile-bottom captures reached scrollY=3000. Visible images have a bounded 10-second decode wait, and finite animations finish before capture; failed/timeout images are reported. Seven Káloz portrait image waits per size timed out in the verified run; the town background loaded and was visually checked. The owned sandbox directory was removed. Locations captures explicitly reset scroll to zero.

## 2026-11-16 — Mérőeszközök package complete: B7 task counters and W9 text-key lint

- B7: F9 now offers three fixed task types (first sentence, background setup, other), Start/Finish/Cancel, live click count and elapsed wall time. The existing debug trail owns the measurement independently of its 60-step ring, in sessionStorage; navigation/reload and closing the panel keep the active task. Debug-panel clicks are excluded. Finishing sends only UUID, preset task, desktop/phone, count and milliseconds; cancelled tasks are not sent. Failed saves remain locally retryable with the same ID.
- Local diagnostics: POST /api/dev/ux-measurements validates the exact bounded numeric payload, stamps server time and deduplicates IDs across rotated logs (1 MiB plus one rotated file in the external data directory). No schema/canon/profile/media change. The phone proxy permits only this POST, with its existing Tailscale identity, exact origin and CSRF guards; no weekly/admin reads were exposed. Weekly JSON, the Rendszerállapot weekly tab and doctor Markdown aggregate count and average clicks/time by task and surface over the last seven days.
- W9: client-lint scans all public JS modules plus HTML translation attributes, both literal quote styles and template interpolations; runtime key prefixes ending with a dot are exempt from missing-key failures and mark matching dictionary entries as used. Comments and regex/string contents do not count as calls. The actual Hungarian dictionary is evaluated for keys in an isolated VM; missing keys fail, unrecognized uses are warnings only (103 at this check, including dynamic conditional keys). No keys were deleted. Synthetic typos are detected after every existing client module's syntax.
- Verification: npm test -- --changed: 398/398 passed (134 files). Focused checks passed again after the final lint self-check and authenticated phone-write test. Edge sandbox walkthrough: real F9 Start, one navigation click, reload, Finish, deliberately failed first save, same-ID retry, and weekly summary with one run/one click. No AI or travel action was invoked. T0 --debug before: ui-shots/2026-11-16T16-34-00-378Z; after: ui-shots/2026-11-16T16-39-47-139Z (16 images each, including F9 at 1366x800 and 375x812); owned sandbox copies cleaned up. Documentation and package status updated; no work begun on package 2.

## 2026-11-16 — V1: destination scroll and return to character list

- client.js navigate() waits for the destination render, then scrolls instantly to the top. Plain render/profile-tab updates do not reset scrolling. A navigation sequence prevents an obsolete completion from scrolling a newer screen.
- Leaving Characters for a profile or the shared template captures the current list offset and search query. The explicit back-to-Characters action restores both; sidebar navigation starts at the top with an empty search. A profile reached from elsewhere cannot reuse an unrelated list position. The route/hash/history behavior stays as before (A1 remains separate).
- T0 gained --navigation / --verify-navigation: actual list -> profile -> back, then scrolled profile -> Locations, with no forced destination scroll. Before: profile 1800, returned list 3000, Locations 209 desktop / 1032 mobile. After at both 1366x800 and 375x812: profile 0, returned list 1800, Locations 0. Artifacts outside OneDrive: ui-shots/2026-11-16T16-48-50-129Z and ui-shots/2026-11-16T16-49-24-252Z (10 PNGs each plus report). No AI, travel, live-database or media writes.
- Added four synthetic navigation tests: filtered return versus sidebar navigation; unrelated destinations and template return; awaiting layout; obsolete/failed render. The focused client run passed 17 tests. Usage and plan status updated; V2 has not been started.
- Final validation: npm test -- --changed passed all 402 tests across 135 test files. The strict T0 navigation verification passed at both viewport sizes; owned sandbox copies were cleaned up.

## 2026-11-16 — V2: permanent delete belongs to the current media selection

- The global topbar button was injected by permanent-media-delete.js controls(), rather than index.html. Removed that injection. The gallery button remains in the existing library/profile-media bulk toolbar, starts hidden and appears only for selected images, with the Hungarian label “N kép végleges törlése”. Clearing selection hides/disables it immediately; duplicate IDs and videos do not inflate the image count.
- Gallery control is hidden while the single-image viewer owns the delete target; closing the viewer restores the original gallery selection and count. The separate viewer button, capability/protection checks, deletion requests, journal/trash behavior and actual confirmation behavior are unchanged. Existing code has no extra confirmation dialog for this permanent-delete action; V2 does not add or remove one. New/edited presentation labels live in i18n.js.
- T0 --selection / --verify-selection captures home, empty gallery, two selected images and cleared selection at both sizes, without pressing delete or sending writes. Before: ui-shots/2026-11-16T16-53-56-826Z; after: ui-shots/2026-11-16T16-54-34-754Z (8 PNGs each plus report, outside OneDrive). Strict browser checks passed: homeDelete=0, emptyDelete=0, exact two-image label, clearedDelete=0 at both sizes. Both layouts visually checked.
- Four synthetic UI/selection tests cover initial hiding, image count/deduplication, clear, protected/unavailable capabilities, stale answers, viewer transitions and supported list scopes. Existing backend delete test still passes with CSRF, version, canon and file-preservation checks. Focused run: 24 passed. npm test -- --changed: all 406 passed (136 files). No live-data/media/canon writes, installation or paid calls. Documentation and plan status updated; V13 not started.

## 2026-11-16 — V13: descriptive Play top-bar controls

- Every top-bar button and summary now has an escaped Hungarian title and aria-label, including map/town/current-place navigation, car/foot selection, wait choices, sleep and all menu actions. Waiting already used a duration menu; its summary now explains that choice rather than incorrectly claiming an immediate next-slot jump. The 15/60-minute and next-slot actions explicitly say that time passes; no action, confirmation, keyboard shortcut or paid-call path changed.
- Unread badges explain the count in title/aria-label. Menu and Messages names include the count; the existing read-only poll updates both badges and names together and removes stale badges at zero. The AI indicator is visibly named AI-keret, with spent/cap in USD and consumed percentage on the meter's title, accessible name and value text. Its warning and budget behavior is unchanged.
- Short icon labels now remain visible above 1280 px (previous cutoff 1399); the existing one-line desktop bar and scrollable phone controls stay in place. AI label does not wrap on a phone. The shared topHelp translation wrapper is included in W9 key scanning, with a typo regression test.
- Added three synthetic tests: all travel/navigation variants have descriptive names; AI meter/cap bounds and currency; unread updates including zero. Focused client/mobile tests passed; npm test -- --changed passed 409/409 across 137 files. T0 --verify-topbar validates every button/summary/meter plus wide-screen text. Before: ui-shots/2026-11-16T17-12-13-008Z (18 controls lacked explicit title/aria-label pairs; 1366 px labels hidden). Final after: ui-shots/2026-11-16T17-16-39-462Z (14 PNGs and report, both sizes, outside OneDrive). No AI, wait, sleep, travel or media writes were invoked. Usage and plan status updated; A9 not started.

## 2026-11-16 — A9: reopen Play at Palor's current location

- Only map/town preferences are read and written in lu-play-view; legacy journal/relationships/messages/settings values are ignored. Opening menu pages no longer overwrites the last spatial preference. Place displays continue to persist as map, as before.
- Each first render after leave() resets the in-memory menu mode to the spatial preference, clears the old scene and resolves the current server node. An actual room opens through the existing read-only place endpoint; a stale remembered town is corrected to the actual town. Unknown nodes fall back to the world map; a failed room read cannot show the previous scene or an unrelated town. In-session menu rerenders remain on the menu; conversation restoration and actual position/travel rules are unchanged.
- Four synthetic tests cover legacy/corrupt/blocked storage, all menu modes, persistence, same-instance reopening, current rooms/towns, unknown nodes and failed room reads. Focused client/mobile/topbar/resume run: 27 tests passed. npm test -- --changed: 413/413 passed across 138 files.
- T0 --resume / --verify-resume reproduces old settings storage, exits/reopens the same UI instance from Settings and reloads the page. Before all three entries showed settings at both sizes (ui-shots/2026-11-16T17-20-21-059Z). Final after all three were spatial (ui-shots/2026-11-16T17-22-52-674Z), with strict real-room ID checks when applicable. Eight PNGs plus report per run, outside OneDrive. No settings saved, time advanced, AI/travel invoked, media/canon/live database changed. Owned sandbox copies cleaned up. Plan status and dev-tool usage updated; A10 not started.

## 2026-11-16 — A10: sleep as an explicit wait-menu choice

- Moved the existing morning action from the top-level bar into the initially closed Várok menu, labelled Alszom reggelig. Its existing action binding, clock jump, world processing, conversation handling and away-from-bed confirmation are unchanged. The wait-menu accessible description now includes sleep. This implements A10's menu option; no new undo timer or second confirmation flow.
- Phone verification exposed the old menu clipping inside the horizontally scrolling top actions. The wait dropdown is now positioned below the top bar (its existing backdrop-filter provides the containing block), outside that clipping area, with >=44 px menu buttons on phones. Desktop anchoring remains unchanged. The sleep button's actual on-screen hit target is checked, not just DOM visibility.
- T0 --sleep-menu / --verify-sleep-menu captures closed/open/closed-again at both sizes, counts time-step requests and never presses sleep. Before: ui-shots/2026-11-16T17-41-24-694Z. Final after: ui-shots/2026-11-16T17-43-56-914Z (8 PNGs each plus report, outside OneDrive). Strict checks passed: no visible sleep action while closed, one reachable menu action while open, phone height >=44 px, and zero /api/play/wait requests.
- Added two synthetic regressions: sleep appears once inside the closed menu with all wait options retained; the unchanged action calls until:morning at home, while away it still confirms and cancellation sends no request. Focused client/mobile/topbar run: 25 passed. npm test -- --changed: 415/415 passed across 138 files. No live data, media, canon, paid calls or actual game-time steps were changed during verification. Documentation and plan status updated; A12 not started.

## 2026-11-16 — A12: explicitly select the group conversation participants

- The arrival action and its existing G shortcut now open a native modal checkbox chooser. It lists existing present people, checks the first four by default, requires 2–4 selections, shows the live count and starts only on Beszélgetés indítása. Cancel/X/Esc return without a request; focus returns to the caller. Labels are escaped, Hungarian text lives in i18n.js and rows have 44 px touch targets. The modal owns keyboard input so background Play shortcuts do not fire.
- startGroup passes the selected stable character_ids to /api/play/group-talk. The server validates array shape, distinct 2–4 IDs, current presence and meetable cast before the model call. Palor/unknown/absent IDs are refused; an existing conversation cannot swap participants through this field. Omitting the field preserves the old default-first-four API behavior. Continuation, consent/stage rules, profiles, memory and canon remain unchanged. A rejected opener restores the arrival UI without retrying.
- Synthetic tests cover chooser defaults/count validation/cancel, exact opener IDs, failed-start recovery, model-call-free invalid selection rejection, selecting the fifth man out of five and retaining the chosen participants in subsequent turns. Full npm test -- --changed: 417/417 passed (139 files); client, group and mobile checks passed.
- T0 --group-picker / --verify-group-picker uses five synthetic male UI fixtures via read-response interception; no characters or places are created. Before: ui-shots/2026-11-16T17-49-41-422Z (arrival only; no picker). After: ui-shots/2026-11-16T17-52-06-336Z (8 PNGs plus report). Both sizes passed: four defaults, fifth selectable, five disables Start, four selected after replacement, Esc closes, zero group-talk requests. No paid calls, time/travel, live database, media or canon changes. Documentation/plan status updated; A17 not started. Restart the program and refresh the browser together to load the new server contract and UI.

## 2026-11-16 — A17: readable request errors and deliberate status checks

- New shared public/api-json.js wraps fetch plus JSON decoding for client.js api(), location-canvas request() and character-generation write(). Network failures, HTML/truncated/empty responses and invalid JSON payloads become Hungarian messages without leaking raw response bytes. Valid server JSON errors retain translation, status, code and request ID. Transport failures use status 0 and keep the actual HTTP code separately as httpStatus, so unreadable HTTP 409 responses cannot enter existing business-conflict write-retry branches.
- Main errors and initial screen loads offer Újra – állapot betöltése. It rerenders the current screen rather than replaying the triggering operation. Locations can check the saved plan without changing the local draft, including errors inside its modal. Generation checks the known run/context only; it never resends execute/approval/preparation through the new retry control. Its prompt/reference draft and stable preparation request key remain intact. An ambiguous write explicitly warns that it may already have completed. No automatic retry was added; the existing read-only generation polling now exposes the same manual recovery. The helper is on the desktop static allowlist; existing mobile routes were not broadened.
- Error toast layout wraps cleanly on a phone, with a 44 px status-check button. All new wording is in i18n.js. T0 --request-errors / --verify-request-errors injects HTML 502 and a refused connection in browser reads, restores the connection and verifies both recovery buttons. Before: ui-shots/2026-11-16T18-00-16-481Z (raw errors, no retry). After: ui-shots/2026-11-16T18-04-31-194Z (8 PNGs and report, both sizes), passed; no live server shutdown or forwarded writes.
- Tests: malformed/null/scalar JSON, connection failure, uncertain writes/one attempt only, metadata and CSRF/body preservation, retry click locking, generation status-only recovery and retained drafts. Focused client/location/generation/helper run: 32 passed. npm test -- --changed: 422/422 passed (140 files); final transport-status guard was followed by the 32 focused checks passing again. No live catalogue, media, canon, upload or paid call changed. Documentation and plan status updated; A25 not started. Program restart is required to serve the new helper, followed by browser refresh.

## 2026-11-16: A25 travel hints; quick fixes package complete

- World-map towns, town pins and scene doors show an immediate, keyboard-accessible custom hint with the existing destination/ETA and known people. Late ETA title updates also refresh an open hint. No unknown presence or travel time is invented.
- A 430 ms touch hold opens the same hint and consumes its ensuing click, preventing accidental travel. Short taps retain their action; movement, scroll and pointer cancellation cancel the hold. Escape, blur, resize and leaving Play dismiss it. Existing aria-describedby values survive dismissal.
- T0 before: ui-shots/2026-11-16T21-04-47-799Z (14 PNG); after: 2026-11-16T21-08-36-096Z (18 PNG), both outside OneDrive. Desktop and phone-size hover/hold checks passed with zero travel requests. The read-only town screenshot now uses the actual town ID as its display position, as required by A9.
- Verification: 14 focused lint/topbar/resume/group-picker tests and two synthetic pointer/scroll/hint tests passed. Visually checked the 375x812 touch screenshot. No live writes, installs or paid calls.
- The owner requested all remaining packages sequentially; this supersedes the plan's one-package-per-session guideline. Package 3 follows next.

## 2026-11-16: A5/B8/A6 persistent place scene and decoded transitions

- Play now updates its top bar and scene parts while retaining the scene root, background layers, unchanged figures and doors. Door tools, item/time refresh and background uploads no longer rebuild the whole scene. Figure entry animation is limited to entering a different place; same-place refreshes settle the stage.
- New play-scene.js keeps two image layers. The old decoded background stays visible until the incoming image decodes, then a 400 ms opacity crossfade switches them. Missing/failed images use the place placeholder; stale asynchronous completions cannot overwrite a newer render. Reduced motion removes the transition. The desktop and restricted phone listeners serve the shared module.
- openPlace no longer replaces the previous scene with a skeleton. Passage pictures wait for decode before their display timer starts; pending pictures leave the previous screen visible and remain skippable. Image decoding is bounded to 15 seconds and failures do not leave broken-image icons.
- T0 uses synthetic read-only scenes, including phone:true at 375x812. Before: 2026-11-16T21-11-47-564Z (10 PNG). Verified after: 2026-11-16T21-16-56-273Z (12 PNG), outside OneDrive. Both sizes preserve the root during tools/refresh and hold the previous image/title during an explicitly delayed decode before showing the new room. Visually inspected the phone result.
- npm test -- --changed: 426/426 tests passed across 142 files. Focused image-readiness/passage tests cover delayed decoding, invalid images, timeout and skip. No live data or provider calls.

## 2026-11-16: B9/A23 worker cutouts, warm neighbors and B10 day-part transitions

- Sprite flood-fill and trimming now run in a dedicated same-origin OffscreenCanvas worker, with the existing border/green-screen method factored into a pure pixel module. Concurrent consumers share a job; figures are decoded as a batch before being assigned together. Worker failure/timeout falls back to the original asset without doing heavy pixel work on the main thread.
- Derived transparent WebP is kept in the browser's versioned Cache Storage, outside OneDrive (128 entries; 64 in-memory promises). No original, profile or canon is edited. Sprite URLs include their existing version. This is the Worker alternative in B9, so no server media cache/converter or package installation was added. Desktop and restricted phone asset lists include both worker files.
- Up to six neighboring exits warm backgrounds and their present characters' figures using read-only place requests, coalesced for 30 seconds. Town layouts are coalesced for 60 seconds and explicitly invalidated after successful layout saves/resets. Failed reads never become cached successes; caches are bounded.
- Day-part colors now interpolate on the retained scene overlay, and background filter changes transition smoothly. Waiting no longer dims a place scene. Passage images start their Ken Burns movement and display time after decode; reduced motion disables movement/transitions. Entry-only dialogue animation is cleared after arrival.
- Synthetic before images: 2026-11-16T21-20-24-455Z (12 PNG); verified after: 2026-11-16T21-24-57-651Z (14 PNG), outside OneDrive. Two Worker-WebP figures and persistent day/night scenes passed at both sizes; no travel/time/AI request. Pixel tests preserve white clothing, green pockets and transparent assets; cache/worker tests cover coalescing, invalidation and failure.
- npm test -- --changed: 430/430 tests across 143 files passed. No live writes, installs or provider calls.

## 2026-11-16: A3/B11, A4, A2/B3 and B14 dialogue package

- In-person/group inputs are growing textareas (up to five lines); Enter sends, Shift+Enter inserts a newline, IME composition is respected, and Up recalls the previous Palor line only into an empty draft. Drafts and selections survive redraw; drafts also survive minimization. Suggestions fill the editor by default; double-click sends once. A validated quick_send setting explicitly restores single-click sending.
- Escape minimizes the current one-to-one or group talk into the existing return pill, preserving its identity/cast, with no end/save/model request. It clears photo display. The return pill reserves space above itself for the arrival box on phones. Modal cards, zoom, story and chooser overlays retain keyboard ownership. Goodbye remains the explicit ending action.
- Figures and arrival names now open a native, focus-managed person card before any opener. Only its Megszólítom button starts a new in-person talk; existing talks are resumed, and another talk cannot silently replace one. Message opens the phone thread without sending; Album retains the existing visibility gates.
- New GET /api/play/known-character/:id projects shared talks/plans and relationship levels only. Private character memories, friends, creator fields and level-change reasons are omitted. Participant notes never become character prompts. B14 shows the last shared conversation, open promise and upcoming appointment without an AI call, including when resuming a stored talk.
- T0 synthetic before: 2026-11-16T21-29-53-557Z (8 PNG); verified after: 2026-11-16T21-39-07-461Z (12 PNG). Both sizes preserve drafts, edit suggestions, minimize/restore and show the card with zero action/AI requests. Actual play-mobile.html/play-mobile.js also passed the read-only sandbox check: 2026-11-16T21-39-15-688Z (6 PNG). Visually inspected the phone card and actual mobile page.
- npm test -- --changed: 434/434 tests across 144 files passed. Synthetic tests cover keyboard/IME, suggestion settings, group Escape state, reminder escaping, participant privacy and no extra model call. No live writes or paid calls.

## 2026-11-16: A7/B6 remembered travel, V11/V12 readable maps

- Between-town travel remembers the exact selected mode, own vehicle or ride in local browser storage. It asks again for an unavailable choice, a newly available train/ride, explicit forced selection, or the validated always-ask setting. Local car/walk controls now explain their scope.
- Reused choices have a 1.2-second preflight with Másképp megyek / Mégse, before any travel write. Changing opens the chooser; cancelling, Escape or hiding the tab does not move time or Palor. An in-flight guard prevents parallel trips, and internal automatic-selection metadata is never sent. Once a request is sent, it is never replayed to change mode.
- World-map crowds are placed above labels with collision checks and at most three faces plus a remainder badge. A final noninteractive label layer keeps names/subtitles visually above the artwork. Labels are clamped inside the map, including the Pécs sign.
- Town labels move independently of saved pin positions, use leader lines when needed and retain full names in accessible hints. Presence and room-count badges each have a title and accessible explanation, plus a visible legend. Map sizing uses its actual top edge and fits both axes; 1366x800 town view has document height 800 with no vertical scrolling.
- T0 before: 2026-11-16T21-42-33-813Z (14 PNG). Verified after: 2026-11-16T21-51-33-094Z (18 PNG); actual mobile page: 2026-11-16T21-52-05-532Z (6 PNG), all outside OneDrive. Both sizes have zero avatar/label or town-label collisions, no clipped world labels and no unexplained badges. Chooser cancellation and preflight change are tested without travelling.
- npm test -- --changed: 437/437 tests across 145 files passed, including unavailable/new options, exact ride/vehicle preference, preflight-before-write and unchanged saved map coordinates. No live writes or paid calls.

## 2026-11-16: V5 reference decoding and V4 readable home errors

- Diagnosis on a sandbox copy reproduced all three currently affected references. Their approved crop coordinates reach the image edge: JavaScript validates their sums as 1, while Windows PowerShell decimal conversion can sum slightly above 1 and throw Invalid crop. The PS decoder now permits only floating-point tolerance (1e-12 after double conversion); strict JavaScript crop validation, approved coordinates, original bytes, reference IDs and canon remain unchanged. Synthetic tests reproduce these boundary values.
- File thumbnails and in-memory MCP/reference images now share windows-image-decoder.mjs and its persistent NDJSON PowerShell worker. It preserves EXIF normalization, bounded image/output dimensions and byte limits. The old thumbnail.ps1 entry point retains the numerical fix for an already running server until restart. Workers suppress progress CLIXML and retain the actual bounded error cause (up to 500 characters) for diagnostics.
- Concurrent identical reference requests coalesce. Failed source-bytes/crop/output-size combinations are negative-cached for ten minutes with bounded cache size; changed bytes or crop can be tried immediately. Real corrupt-image and injected-failure tests verify the cause and that repeated requests start no new job/process within the cache interval.
- A failed approved preview becomes a keyboard-accessible Nem tölthető be – megnyitás button using the existing media opener. Home errors group repeated events by resource and character, show human text/counts, and link directly to the Approved identity tab. Raw routes, UUIDs and diagnostic text remain in the System status errors view, not the home card.
- T0 reference before: 2026-11-16T21-54-43-306Z (6 PNG). Forced-failure after: 2026-11-16T22-01-44-563Z (6 PNG). Real affected references after: 2026-11-16T22-09-49-086Z (6 PNG), all decoded successfully with no placeholders. Home before: 2026-11-16T22-02-41-798Z (2 PNG); verified grouped card/target after: 2026-11-16T22-09-12-471Z (6 PNG). Artifacts remain outside OneDrive; private catalogue IDs are supplied via CLI or discovered at runtime, not embedded in the script.
- npm test -- --changed: 442/442 tests across 147 files passed. Focused reference/crop/original-byte tests, real Windows pool tests and canonical-tab link checks also passed. No live database writes, original-media edits, installs, uploads or paid calls.

## 2026-11-17: V9/A14/B1 profile reading, A15 atomic autosave, V6/B2 readiness

- Profiles start in a reading view with one expanded group, sticky group navigation below the top bar, six-line expandable long text and literal proposal-marker counts. Fact, impression, hypothesis, legacy and canonical appearance remain distinct, with source and creator/public visibility. Empty/hypothesis filters and an explicit editing switch preserve existing content.
- The serialized autosave retains assertion kind, interpretation and visibility. A single transactional manual endpoint validates structured/template versions and legacy values, mirrors legacy columns and appends attributed history atomically. A failed mirror rolls back all changes. Canon is untouched. Uncertain writes retain the browser draft and block automatic retries until read-only reconciliation; conflicts require an explicit choice.
- Desktop and authenticated mobile review share this save path; mobile origin, identity and CSRF protection cover the new route. Readiness is fetched in one batch and shows profile completion, dressed figures, weekly routine, a home on the placed map and acquaintance with Palor. Card captions shorten aliases/occupation with full text available as a hint; filters and sorting reuse existing cards.
- Synthetic T0 before: 2026-11-16T22-15-16-419Z (8 PNG); verified after: 2026-11-17T06-04-00-218Z (14 PNG). Both viewport sizes cover reading/editing, sticky groups, long-text expansion, filters, completion and a browser-only mocked autosave. No real action requests are allowed. Images and reports are under LOCALAPPDATA, outside OneDrive.
- npm test -- --changed: 446/446 across 149 files passed; focused tests additionally verified mobile save authorization and sexuality/speech legacy mirroring, restart and backup compatibility. No installs, paid calls, live database/media changes or canonical writes.

## 2026-11-17: A1 routes and A24/B24 direct Play startup

- Studio views and each profile tab now have stable hash routes. Navigation pushes history, restores browser Back/Forward and reload state, and flushes pending edits before leaving. Profile cards are real links for bookmarks/new tabs; the rename page returns to its stable-ID profile. The old #locations entry remains compatible.
- Home starts with a read-only resume card showing the current place and game-clock slot. An optional browser-local preference opens Play on an otherwise empty entry URL; explicit routes always win. Start Living Universe Play.cmd starts or reuses the existing app, waits for readiness, then opens #/play without a game action.
- Separate desktop and authenticated-phone manifests launch the actual Play entry, with local 192/512 icons and standalone display. A network-only service worker stores no private page/API/media responses. Phone installation assets retain Tailscale authentication; no desktop studio route was exposed.
- T0 before: 2026-11-17T06-04-46-693Z (10 PNG). Verified routes/resume after: 2026-11-17T06-10-35-602Z (8 PNG). Actual mobile page: 2026-11-17T06-09-49-923Z (6 PNG). Reload of a canonical tab, Back/Forward, startup preference, explicit Home override, manifest and icons passed at both sizes with writes blocked.
- npm test -- --changed: 448/448 across 150 files passed, including malformed routes, storage denial, retained list scroll/search and phone installation asset authorization. The Windows launcher was prepared and syntax-checked, not run against the live app; installation of the browser icon remains an owner action. No live writes, paid calls or dependencies.

## 2026-11-17: A11 shared dialogs and B25 cancellable commands/notification queue

- Replaced browser-native prompts/confirmations in Play and the studio (including factory, profile review, media review, system tools and the restricted phone editor) with a shared themed native-dialog component. Labels and values use text nodes, focus remains in the modal and returns to the trigger, Escape/cancel/page exit return no value. Guest description and an optional, unchecked paid-portrait choice are one form; cancel never creates a guest.
- Desktop and phone toasts retain independent cards instead of replacing previous messages. Errors remain until dismissed; successful messages expire separately; status-only recovery retains its read-only behavior. Notifications remain actionable over an existing dialog.
- Sleeping, accepting all profile proposals and putting down an item have a five-second undo window BEFORE any operation is sent. Undo, dismissal, Escape, hiding/leaving the page or navigation cancels the deferral. Duplicate sleep actions are guarded. Once submitted, the existing operation is not replayed or compensated automatically.
- T0 before: 2026-11-17T06-12-31-500Z (12 PNG). Shared-form and notification/undo after: 2026-11-17T06-17-20-373Z (6 PNG); actual phone page: 2026-11-17T06-19-00-853Z (6 PNG). Both sizes verified cancel/focus return, text escaping, unchecked portrait default, three simultaneous notices, undo and timer expiry without action requests. Visually checked the phone form and notice stack.
- npm test -- --changed: 449/449 across 150 files passed. Sleep tests cover away confirmation, zero requests on undo and duplicate-click serialization. No installs, live writes, paid calls or canon changes. W5 searchable selection/draft work remains in the planned studio package.

## 2026-11-17: A20/B20/A21 generation workflow; B17 capacity estimate and ceiling

- The Sogni panel selects available approved face/body references (or still-valid last choices) and preserves the composition draft. Preparation remains local. A separate, explicitly acknowledged upload step asks Sogni for a non-generating estimate with confirm_cost:false and a zero capacity ceiling. Only a bounded HTTP 400 with a positive documented estimate is accepted; an unexpected execution response or unknown response shape fails without retry.
- The estimate produces a new attributed manifest hash. Approval must bind that new exact plan. Capacity ceilings travel unchanged to the single paid workflow start; over-cap or expired estimates cannot be approved/executed. Provider responses do not justify a capacity-to-Spark/USD conversion: monetary values remain explicitly unknown. B17 monetary-schema validation remains pending a live account trial; no price is invented or hardcoded. Reference/canon changes and provider settings still invalidate the plan.
- One exact-plan approval can approve and start one image; the existing per-run upload/cost acknowledgement stays mandatory. Completion shows the result in place, with explicit Gallery/Open/Again/Variation/Withdraw controls; Again/Variation only compose a fresh proposal and never auto-submit it. Canon is not promoted. A durable-run observer shows active work and announces new results across studio screens using GETs only. Ordinary talk/wait/travel/settings and profile text edits can continue; file-operation guards remain.
- T0 real-panel before: 2026-11-17T06-26-34-041Z (4 PNG). Verified synthetic pending/running/result/background notification after: 2026-11-17T06-41-49-737Z (10 PNG). Both sizes verify preselection, disabled unacknowledged approval, active-work chip, no forced navigation and reuse of the prompt; every action/AI write is blocked by T0.
- npm test -- --changed: 455/455 across 151 files passed. Additional focused cases cover estimate-upload acknowledgement and CSRF, stale hashes, cap/expiry, safe parallel play, one start, retained results and no automatic retry. Provider behavior was checked against https://docs.sogni.ai/api-reference/workflows/ and https://docs.sogni.ai/api-reference/direct-generation/; all executable tests use synthetic providers.
- Owner reported a Sogni account/API-key problem during implementation. No live Sogni calls, credential changes or account repairs were attempted. Live monetary-schema and key validation wait until the account is restored; remaining implementation proceeds with mocks.

## 2026-11-17: B18/A22 backgrounds and B22 guest portrait provider choice

- A separately configured Sogni text-to-image provider can prepare a location background from the existing backgroundPrompt, for day/evening/night and two to four variations. It is disabled unless an explicitly allowlisted text model and key are configured; the reference-edit model is never silently substituted. Models were checked against https://docs.sogni.ai/api-reference/direct-generation/; their quality and real account availability are not certified by mock tests.
- Exact text, count and capacity ceilings are reviewed before estimate/upload acknowledgement and per-run cost approval. Work runs durably in the background; interrupted/uncertain attempts never resubmit. Temporary decoded PNG/JPEG results remain outside OneDrive until the owner chooses one. Selection uses the existing background saver with time-of-day filenames, preserved prior media and stable catalogue IDs. The new records and attributed history are portable application_settings entries; unselected runtime files are not claimed to be backup originals.
- Guest portraits can explicitly use OpenAI (existing behavior) or a separately approved Sogni text-only plan. A Sogni failure never falls back to OpenAI. This path creates no character/canon and sends no character reference picture. A selected new portrait disables an incompatible older shirtless presentation while retaining its file. No automatic shirtless edit is added to the Sogni path.
- Background and shared-scene uploads now send the original File as bounded binary PNG/JPEG with real XHR byte progress and a separate validation/saving state. Legacy JSON uploads remain compatible. Lost upload responses are not retried. Existing decoders, duplicate detection, path containment and non-overwrite rules still apply.
- T0 before: 2026-11-17T06-45-32-602Z (12 PNG). Verified synthetic background composer/variants, guest composer and 37% upload progress: 2026-11-17T07-39-35-033Z (10 PNG). Actual mobile page: 2026-11-17T07-41-41-709Z (6 PNG). Both sizes use GET fixtures and no AI/approval/upload/selection actions. Visually checked the desktop variant selector and phone portrait form.
- npm test -- --changed: 459/459 across 153 files passed. Focused tests cover original binary bytes, invalid files, deduplication, separate model configuration, zero reference uploads, estimate/approval/hash/cap gates, local variation previews, one selected background, existing guest identity, no new characters/canon and no silent OpenAI fallback. Owner's Sogni account/key problem remains a live-validation limitation; no live call or configuration change was attempted.

## 2026-11-17: Owner-approved scoped generation sessions

The owner explicitly approved the exact scoped-session exception in docs/SESSION_APPROVAL_JAVASLAT_2026-11-17.md and its insertion into AGENTS.md. The authenticated admin can approve a fixed list of exact image jobs with named references, provider/model/settings, expiry, image/capacity/USD ceilings and explicit upload acknowledgement. A changed scope requires a fresh grant. Reservations are atomic before dispatch; unknown prices and uncertain outcomes never lead to automatic resubmission. Existing per-run approval and canon gates remain. This policy approval alone enables no live session, paid call or private-media upload. The initial implementation is verified with synthetic providers; live Sogni validation waits for the owner's account recovery.

## 2026-11-17: A19/V10/B4 location hub and B5 quick navigation

- Locations has Tree/Map/Backgrounds/Doors tabs with stable routes. It combines the existing layout canvas, actual town pin and room-exit editors, daypart background inventory, binary upload and explicit Sogni plans. Metadata editing opens the existing stable-ID editor; details show recorded home/work links and actual eligible background media. Untimed images remain labelled unknown rather than inventing a daypart. Old location-tool entries lead to the hub.
- The canvas fits all visible rectangles on entry/resize, groups source labels by their real top ancestor and makes the inspector collapsible. Save/Review/Undo remain primary; secondary tools are in More. A stale local/server draft requires a choice before editing; the local candidate has a session recovery copy. Loading a version creates no server write. The root identity remains immutable.
- Studio embeds the existing Play presentation editor with scoped reads and only town-layout/room-exit writes. It cannot travel, wait, talk, invoke AI or upload files through that adapter, and does not overwrite Play's remembered view. In Play, map/door tools lead to the studio. A hub button labelled Travel here in Play is an explicit travel action using the existing mode chooser, never a hidden preview.
- Recent/favourite chips and Ctrl+K search cover real places, current known person locations and screens. Unknown locations cannot be chosen. Favourites are browser-local; entering/cancelling/searching the palette sends no action. Escape closes a populated search without minimizing the underlying talk. All chosen trips reuse the existing travel flow.
- T0 before: 2026-11-17T07-49-40-560Z (10 PNG). Verified hub after: 2026-11-17T12-01-13-476Z (14 PNG); quick navigation after: 2026-11-17T12-18-48-727Z (8 PNG). Both sizes cover fit, required version choice, all hub tabs, palette/favourite state and zero travel/talk/wait requests. Visually inspected laptop map and door editors.
- npm test -- --changed: 463/463 across 155 files passed. Tests cover wide-tree fit, source grouping, studio request guard, accent-insensitive search without invented locations, valid favourites, routes, atomic saves and unchanged canon/media protections. No live changes or paid calls.


2026-11-17: Sogni variations, scoped sessions and Play picture orders

Reference runs support one to four separately registered outputs with stable media IDs, exact manifests, per-output feedback, portable receipts and local-only recovery after a partial registration failure. Withdraw and permanent deletion account for every variant; approved references remain protected. A scoped grant freezes existing jobs and reserves their verified estimate atomically before dispatch. Unknown USD prices block session approval, uncertain outcomes keep reservations, and revocation blocks further dispatch. No live Sogni call, private upload or live grant was made.

Conversation snapshots reuse the participant-scoped scene prompt, approved Palor/partner bindings and existing scene placement after explicit variant selection. Figure orders reuse needs/brief/jobs/place and the local InsightFace method; ambiguous faces abstain and body fidelity remains unknown. A finite figure worker requires a separately approved session and never resumes or retries a paid request automatically. Background proposals still use the separately approved text-image path; a mixed figure/background session worker remains pending the verified monetary-estimate contract.

2026-11-17: Shorter studio pages and shared name selection

Living World opens on Today, with readiness and social reads deferred to their tabs. Days, character place blocks and message lists start collapsed; deficit controls open the owning character/editor. Image Workshop shows date/file size rather than hash filenames, groups offline files without requesting previews, offers explicit OneDrive hydration and opt-out free local analysis, and loads further pages on scroll. Signal queues consult cloud attributes before opening originals. Quick Tag opens on the first nonempty task group and adds searchable, recent-value pickers. Character Factory uses searchable checkboxes and local name/description drafts. Shared Hungarian collation puts explicitly flagged group records last.

Validation: 468 tests passed across 158 files before the final small UI checks; focused generation/identity/import tests passed afterward. T0 before: 2026-11-17T12-43-15-490Z; after: 2026-11-17T13-00-12-778Z, 18 images, both sizes, lazy-tab reads, no browser errors and draft reload checked. Today stays within two viewports. Sogni variation before/after: 12-27-27-447Z / 12-44-10-886Z. Artifacts remain under LOCALAPPDATA/LivingUniverse.


2026-11-17: Minimal shared development checklist

The owner requested a small hierarchical task list, prioritised within the remaining weekly budget. One versioned document in existing application_settings stores stable task IDs, parent/order, text, short notes, completion and active/previous unfinished tasks. Existing backup/restore includes the document. Branch checkboxes aggregate descendants and toggle the whole branch. Cycles and excessive depth/size are rejected. Same-origin CSRF protects the desktop UI; the existing bearer-authenticated MCP service exposes read/create/update/move/delete/active operations to every connected assistant. Stale versions are rejected and request keys prevent duplicate writes. No agents, schedulers, dependencies, character data changes or live service calls were introduced for this feature.

Validation: the shared-data integration test covers authentication, subtree completion, partial parents, reordering, cycle rejection, interruptions, replay/stale conflicts, both MCP transports, restart and export/restore. The full changed suite passed 472 tests across 161 files; a subsequent UI-only scope-name fix is covered by the T0 browser run. Earlier UX work stays paused: package 16 has implementation and focused tests but still needs its remaining validation/documentation; package 17 and the mixed Sogni background/figure session executor remain open. No production restart, paid Sogni request or upload was performed.

Final task-checklist verification (2026-11-17): 17/17 focused tests passed after the final browser fix and exact database-only sandbox allowlist addition. T0 before: LOCALAPPDATA/LivingUniverse/ui-shots/2026-11-17T19-48-43-653Z (2 images); after: 2026-11-17T19-57-18-111Z (8 images). Both 1366x800 and 375x812 passed partial-parent checkbox, active/previous task, collapsed-branch persistence, note editing and reload checks. The synthetic task writes affected only the sandbox database copy, which was removed on exit. Full-suite log: LOCALAPPDATA/LivingUniverse/diagnostics/dev-tasks-20261117-tests.txt (472/472).


2026-11-21: E1 – character distinctness measurement (living characters, owner priority)

Owner priority 2026-11-21: complex, different, living characters come first (docs/ELO_KARAKTEREK_TERV_2026-11-21.md, task branch "Élő, összetett, eltérő karakterek"). E1 adds an offline, deterministic measurement: app/character-distinctness.mjs (innerCoverage = which filled inner-life fields of a person reach his prompt; characterOnly + distinctness = how different the person-specific parts of prompts or replies are, names ignored) and tests/character-distinctness.test.mjs with five synthetic men deliberately unlike each other. No model call, no install, no live data. A live run against a real provider (reply distinctness) is a separate owner-approved step.

Baseline (mock provider, same opening line "Szia! Mi újság veled mostanában?"): 1:1 talk prompt inner-life coverage 100% for all five; person-specific 1:1 material distinctness 0.83. Group scene: coverage only 38–56% per person – goals, conflicts, fears and the dominant motive (attachment / recognition / autonomy / security) are left out by profile-prompt.mjs OMIT.group. This is the E11 target.

Test environment note: on the Linux test VM (Node 22) 52 tests fail before these changes, all image/import/generation/startup tests that depend on Windows or native image tools; none touch conversation or world-engine code. The list is kept with the session and is the comparison baseline; npm test on Windows (Node 24) remains the reference run.


2026-11-21: E11 – inner life stays in group scenes

Group scenes used profile-prompt.mjs OMIT.group, which left out goals, conflicts, fears, coping and all five motives (E1 baseline 38–56 % inner-life coverage). New castProfileTexts(): everyone in the company gets one shared detail level, the richest that fits the scene budget (1800 characters per person, at most 7200). Levels drop background first (habits, coping, relationship speech → biography, occupation, emotional traits, short appearance, minor scales → conflicts and remaining communication scales → personality, and middle-value scales); speech, goals, fears and the five motives are never dropped. Attraction/sexuality only in an intimate group scene, as before; explicit fields only when explicit. Pattern after Covel plugins/character-blueprint/lib/roleplay-notes.js DETAIL_LEVELS (MIT, Covel Contributors), rewritten. 1:1 talk and the world agent are unchanged.

Result: group inner-life coverage 100 % for all synthetic people (tests/character-distinctness.test.mjs); play/world/profile tests: no new failures against the 2026-11-21 baseline. Rollback: revert the commit (no data or schema change).


2026-11-21: E10 character card and E13 secrets

New Szellemprofil group "Szerepkártya" (ghost-profile.mjs cardFields): Hang egy mondatban (play_voice), Viselkedési szabályok (play_rules, up to 3), Ellentmondás / kivétel (play_contradiction), Két jellemző mondata (play_lines) and Titkok (secrets). Each has guidance: derive only from what the profile already says; secrets only from the owner, never invented. They go through the existing proposal/approval flow like any field; nothing is filled automatically. A saved template from before the card gets the five fields appended once at startup as a normal versioned template change (actor code:E10-character-card, history kept, existing fields and values untouched); the live template (v7, 48 fields) becomes v8 with 53 fields on the next restart.

Prompts (profile-prompt.mjs): the card comes first under "SZEREPKÁRTYA (így játszd…)", before the long profile. Secrets are sent only with secrets:true – his own 1:1 talk, the group scene (marked: only he knows, the others do not) and his own world-agent turn – with the rule to let them shape behaviour without saying or hinting at them until the story reveals them; never by default (the System/narrator answer, Palor's profile in other prompts). In group scenes voice, rules and the contradiction are always kept; the typical lines are the first thing dropped. Pattern after Covel plugins/character-blueprint (MIT) and AI Town data/characters.ts (MIT); rewritten.

Validation: tests/character-distinctness.test.mjs (card order, secret boundaries, group levels, one-time versioned template migration); 64 play/world/profile/template test files: no new failures against the 2026-11-21 baseline. Rollback: revert the commit; the appended template fields can be left (unused) or removed through the template history.


2026-11-21: E2 – inner state carried between conversations

Before: "HANGULATOD MA" came from a word test over the day's event titles (same rule for everyone, reset daily); the mood written at a save point was only shown in the history. New app/inner-state.mjs with migration 033-inner-state (additive table character_inner_states, down script included): the existing 1:1 save-point summary call (no extra request) also returns "inner" – mood, strength 0–3, why, up to three concerns in his own life, and what he wants from Palor – from his point of view, given his previous state so concerns carry over. The newest live row is his current state. His mood fades with world days by his profile (half-life 2 days, longer for low emotional stability / high mood reactivity, 0.75–5 days); concerns and the wish towards Palor stay up to 21 days or until replaced. His own 1:1 prompt gets HANGULATOD / AMI MOST FOGLALKOZTAT / AMIT PALORTÓL SZERETNÉL (he may bring them up or avoid them, by his nature); the day's events stay as "A MAI NAPOD" background; with no state yet the old line is unchanged. Group scenes show each person's state in the third person. Rewind marks rows rewound and undo restores them (world-rewind payload.inner).

Patterns: Generative Agents scratch "currently" / revise_identity (Apache-2.0), AI Town perspective summaries (MIT), Covel memory blocks vs facts (MIT); rewritten.
Not yet: group-scene save points do not write inner states; no nightly update (both later). Validation: tests/inner-state.test.mjs; 65 related test files: no new failures against the baseline. Rollback: revert the commit; the table may stay (unused) or be dropped with 033-inner-state.down.sql.


2026-11-21: E3 – motive-based appraisal (the same event hits people differently)

New app/appraisal.mjs, deterministic and offline, from the Szellemprofil scales only (unknown scales say nothing): appraisalLines() gives up to three motive lines, strongest first (attachment, recognition, autonomy, security, reward; high ≥7 or low ≤3 of 10), and one line on how it shows (emotional stability, expressiveness, directness, bluntness, sarcasm, agreeableness). appraiseEvent() gives a person-specific reading of a missed date or a broken promise (rejection / insult / shaken trust / relief / does not mind). His 1:1 prompt gets "ÍGY HAT RÁD, AMI TÖRTÉNIK" (adjust your reaction, do not say it); the missed-date and lapsed-promise notes get his reading; group blocks get it in the third person. No model call, no data change. The poignancy idea of Generative Agents (Apache-2.0) made person-specific; the chain is this project's own.

Validation: five synthetic profiles read the same missed date five ways; appraisal blocks differ (mean distinctness > 0.5); related tests: no new failures against the baseline. Rollback: revert the commit.


2026-11-21: E4 – his own aim in a conversation; he may want to leave

New app/agenda.mjs (deterministic): before each 1:1 talk the character gets one aim from his real situation, in this order – a promise Palor broke (lapsed thread), what he wants from Palor (E2 inner state), his strongest current concern, his conscious goal. In the first six lines he brings it up himself, his own way (directly or by hints, by his nature); later only if it has not come up. Group blocks show each person's aim in the third person. The reply JSON gains "leaving": a short reason when he wants to end the talk himself (busy, hurt, fed up), said in his reply too; the talk response returns it as "leaving" (not stored; a UI marker is a later step). After AI Town "goals for the conversation" (MIT) and Generative Agents conversation planning/ending prompts (Apache-2.0), rewritten.
Validation: tests/inner-state.test.mjs (aim from his wish, leaving returned), tests/character-distinctness.test.mjs (aim from each one's own goal).


2026-11-21: E5 – permission to disagree

New app/stance.mjs (deterministic): every character's own 1:1 prompt says he need not agree with Palor or be nice – he answers by his own opinion, mood and interest and may refuse, dodge or change the subject. From the profile and state: low agreeableness → contradicts and argues; high → yields but keeps his limits and does not pretend; high bluntness → says it straight; hurt (E2 mood negative, still strong) with grievances ≥3 → not won back by one kind line, may stay cool for days until real amends; otherwise a strong negative mood → a bad day, curt or impatient; filled secrets → defends them, may dodge or lie about them; relationship level ≤ −1 → suspicious. Group blocks get a short third-person version. Owner rules (consent, closeness stages, adults only, no forced romance) are unchanged; this only removes the default eagerness to please.
Validation: tests/character-distinctness.test.mjs (E5 cases; every 1:1 prompt carries the permission); related tests: no new failures against the baseline after E4 and E5.


2026-11-21: E6 – where they stand, why the relationship changed, fact rules

The 1:1 save point's inner state also returns palor_view: one or two sentences on where things stand with Palor, as he sees it (e.g. angry because…, waiting for an apology). It is stored in character_inner_states.palor_view (additive column, added by a guarded ALTER for a table created before it) and shown in his next prompt as "AHOGY TE LÁTOD, HOL TARTOTOK PALORRAL". His prompt also lists the reasons of his last three relationship-level changes towards Palor ("MIÉRT VÁLTOZOTT LEGUTÓBB A VISZONYOTOK", closer/further, newest first; rewind revisions excluded), from world_level_revisions which already stored them. The 1:1 summary prompt gets fact rules after Covel plugins/world-ir (MIT): a request, promise, attempt, question, assumption or quoted report is not an event; every sentence belongs to its speaker; Palor's decisions, feelings and consent are never invented.
Validation: tests/inner-state.test.mjs (view and reasons in the next prompt, fact rules in the summary prompt, column migration); related tests: no new failures against the baseline.


2026-11-21: E12 – opinions about people and topics from conversations

The 1:1 save point also returns up to two "opinions": what formed or hardened in him during the talk about someone mentioned (not Palor, not himself) or about a recurring topic, one sentence from his side, possibly biased. world-social addOpinions() stores them in world_beliefs (model 'play-opinion'; a person is matched by full or unique first name, otherwise it is a topic with about_id NULL; event id kept). They appear in his next prompts through the existing "A VÉLEMÉNYED" list; topic opinions are kept apart by name. Opinions do not count as a reflection (lastBeliefAt ignores them), so reflection timing is unchanged; rewind/undo already covers world_beliefs. Opinions about Palor are dropped here (his view of Palor is palor_view, E6). After Generative Agents convo_to_thoughts / keyword_to_thoughts (Apache-2.0).
Validation: tests/inner-state.test.mjs; related tests: no new failures against the baseline.


2026-11-21: E7 – memory recall weighs importance, rare words and reinforcement

New additive side table memory_salience (migration 034; character_memories itself is untouched because three places insert into it positionally): importance 1–5, recall_count, last_recalled_day. The 1:1 save point's existing importance (1–5) is stored with both the character's and Palor's memory of the talk. recallMemories(): the "words of the moment" part is now Okapi BM25 over the same five-letter Hungarian prefixes (app/world-text-rank.mjs, rewritten from Covel rankTexts, MIT), scaled to 0–3 like the earlier count, so a rare shared word (a name, "adósság") outweighs an everyday one; importance adds (importance − 3) × 0.75 (unknown = 3 = no change); a memory that keeps coming back gains up to +1 (recall_count × 0.2), counted at most once per world day for older memories (not the three newest, which are always in). Recency, person, place and grudge terms are unchanged, so all earlier recall tests hold. Weights follow the Generative Agents order (relevance > importance > recency, Apache-2.0) and AI Town memory.ts (MIT) on this engine's scale.
Validation: tests/memory-recall.test.mjs (turning point recalled, trivial not; reinforcement once per day; rare word beats many common); world-audit recall tests pass; related tests: no new failures. Not done: a 200-memory benchmark with a before/after number (later, with E1). Rollback: revert; 034-memory-salience.down.sql drops the side table.


2026-11-21: E8 – slow change: reflection by weight, and how he sees himself

Reflection (world-social.mjs) is now due when the new memories weigh enough – importance from memory_salience, 3 when unknown – with REFLECT_IMPORTANCE = 24 (= the earlier 8 ordinary memories, so average cost is unchanged; owner plan suggested 15, kept cost-neutral instead): five turning points (5) trigger it, ten small things (1) do not. The reflection prompt first has him consider the most important question in his life now (not written out), after Generative Agents focal points (Apache-2.0), and may return "self": how he sees himself now if his memories changed it, resting on numbered memories like any belief. Self-views are stored in world_beliefs with about_id = himself ('önmaga'), excluded from opinions about others, shown in his 1:1 prompt as "AHOGY MOSTANÁBAN MAGADAT LÁTOD"; one without memories behind it is dropped. Rewind/undo already cover world_beliefs. Opinions about others still never concern himself.
Validation: tests/world-social.test.mjs (E8 case; the earlier reflection test unchanged and passing), tests/inner-state.test.mjs (self-view in prompt); related tests: no new failures.


2026-11-21: E9 – off-screen life by rules (two levels of detail, owner 2026-11-21)

World rounds already split the cast (roundCast: near Palor every round, the others in turn); whoever rested got nothing. Now (app/offscreen-life.mjs, wired into simulateDay) two resting characters who know each other and are at the same one of their places in this part of the day may run into each other: places by day part (morning work/routine, afternoon work/routine/other, evening routine/other, night none), a seeded draw per world day + day part + pair (chance 0.15–0.8 by their mutual level), each person once per day part, a pair once per world day, at most 4 per round. No AI call. Each run-in is a world event (kind everyday, model 'rules', payload offscreen) with a one-line summary by their level, a memory for both (importance 2), and it joins the round's meetings, so news travels through it (world-social spread) and Palor may hear it later from someone. Rewind covers it like any world event and its memories. Deterministic: a rewound round replays the same way. No walking, no tile map (owner decision). Ideas after Covel story-events, AI Town invite probability (MIT), Generative Agents chat buffer (Apache-2.0).
Validation: tests/offscreen-life.test.mjs (rules; a real round with eight resting colleagues); related tests: no new failures. Not done: an optional evening "colouring" call for the day's records (owner decision, off by default as planned).


2026-11-21: Palor's character card guides his suggested lines (owner)

Palor is the playable protagonist; the model never writes his words in a scene. His card (Szerepkártya: voice, rules, contradiction, typical lines – filled from his older biography/personality/speech profile, 2026-11-21) now leads the "PALOR BESZÉDMÓDJA" guide that only shapes the three suggested lines ("choices") in 1:1 and group talks (play/palor-voice.mjs palorCard). No character prompt gets it; characters still know Palor only through relationships, memories and shared history. The player picks or types what Palor says. Also: tests/offscreen-life.test.mjs made robust (12 people, up to three world days), since who rests and each draw depend on random ids.


Owner scope reduction – remaining UX follow-up

The owner retained only A16 (navigation/profile-tab speed), V14 (versioned static caching), V7 (character-centred crops of group covers), and completion of the mixed figure/background budgeted generation executor from package 13/B21. Cancel the other follow-up requests: package 16 closure/measurement/documentation, V8, W7, W8, and a standalone live Sogni verification task. Preserve already implemented features. Required validation of the retained changes and all AGENTS.md upload/cost/session safeguards still apply; this decision authorizes no live paid call. The plan and handoff note now point to this reduced scope.


2026-11-22 – Four retained UX tasks completed

A16: coalesce/cache bounded studio reads for thirty seconds, invalidate on attempted writes and window focus, defer rare screens, and retain the profile heading/tabs between tab changes. Pending screen imports cannot render after leaving. V14: snapshot/hash the shipped static asset graph at application start, version every module dependency and serve matching versioned assets immutable for one year; HTML/unversioned assets remain revalidated. Stale build URLs redirect without caching. Private API/media and authenticated mobile no-store protections remain. V7: current approved face references and fresh local face boxes may suggest a character-centred presentation crop; ambiguous/stale references abstain, scanning is explicit and bounded, and Save uses the existing cover-only route. Home lists remaining group covers, excluding owner-marked collection folders. No canon changes.

Package 13/B21: Képműhely → Generálás → Keretes képsor prepares a finite mixed figure/background list, displays the exact manifests and separately approves estimate uploads, then freezes a bounded session grant. Both job types reserve full image/capacity/verified-USD budgets in the dispatch transaction. Unknown USD, expired/changed scope, revocation and consumed reservations block dispatch. Figures retain local face screening with body status unknown; background variations await owner selection through the existing job/placement pipeline with Sogni provenance. No automatic retry/resume/fallback after uncertain billing, no live provider call, upload, installation or canon write. The existing Sogni adapter's unverified USD remains a deliberate live-dispatch blocker.

Validation: 497/497 tests across 170 files, plus T0 before/after (14 each) and retained-four fixtures (12) at 1366×800 and 375×812. Browser checks: retained profile DOM, zero state reads during tab switches, 43 static resources served from cache with zero transferred bytes on reopening, correct per-character crop choice, and disabled grant preparation without monetary quotes. Updated one stale figure test phrase to match the existing supplied-picture continuity wording; generation prompts unchanged. Evidence paths are recorded atop docs/CODEX_TERV_2026-11-16.md.

Deployment verification (2026-11-22): after confirming no active jobs, used the built-in restart. Live home/new module returned 200, immutable static headers and queue API verified, code.restart_needed=false; catalogue, gateway and private tunnel tasks running. No live generation dispatched.


2026-11-22: S1 – who is where, and why

computePositions() now also records why each person is where he is (appointment with Palor / today's event / weekly schedule / his place by role / where he was last seen today), with the existing priority unchanged. His own 1:1 prompt says it ("MOST ÉPPEN: … MIÉRT VAGY ITT: Itt dolgozol, most munkaidő van."), so a character knows why he is somewhere. New owner view: Élő világ → "Ki hol van" tab (GET /api/play/whereabouts): every meetable character in each part of today with place and reason, plus gaps (no linked place at all, nowhere to be at night, a schedule entry pointing to a place that no longer exists); a gap opens that person's places. Deterministic weekly test tests/whereabouts.test.mjs (a synthetic week: workday vs weekend, an event that beats work, a Saturday-evening schedule, an appointment that beats everything, a person with no places who is never guessed). No AI call, no data change. Related tests: no new failures.


2026-11-22: Group scenes – who speaks, own lines only, and a full save point

Each group turn gets a deterministic "KI SZÓLAL MEG" line (after Covel turn-policy "mention", MIT): whoever Palor named (full, first or last name, also with a Hungarian case ending: "Bélával") answers first; if he named nobody, the person who spoke least recently. The group system prompt adds: everyone says only his own words and visible actions, nobody decides another's words, thoughts or feelings, nobody speaks for Palor. The group save point (still one call) now does what a 1:1 save point does: fact rules, each participant's inner state and view of Palor (E2/E6, given his previous state), up to two opinions each (E12, never about Palor), and the talk's importance with each memory (E7). Validation: tests/group-life.test.mjs, tests/play-group.test.mjs; related tests: no new failures.


2026-11-22: Whispers, known places, limited attention

Whispers (after Generative Agents "whisper", Apache-2.0): Élő világ → Ki hol van → "Suttogás" lets the owner plant a thought in one character (POST /api/play/characters/:id/whispers, withdraw /api/play/whispers/:id/withdraw; table character_whispers, migration 035). It becomes his own memory ("Gondolat: …", importance 4, so recall and reflection use it) and stays in his own prompt for 7 world days as "EZ JÁR A FEJEDBEN" (his own thought, believed even if wrong, not said word for word). Never in another character's prompt. An owner action like director notes: not undone by rewind; withdrawing also withdraws the memory. At most 20 active per character.
Known places (after Generative Agents spatial memory): app/known-places.mjs. A character knows his own places, his schedule's places, the places of events he took part in (60 days) and places he heard of in a 1:1 or group talk (summary mentioned_places, exact unique name match; table known_places_learned, rewindable). His prompt lists them (up to 15) and says only these may be described concretely.
Limited attention (after Generative Agents attention bandwidth): world-social spread() takes attention(cid): upset (strong negative mood that has not faded) → may miss a story (0.5), inattentive (Figyelmesség ≤3) → 0.3; attentive (≥7) and not upset → may take in a second story. Deterministic draw per meeting, story and listener; without the function the earlier behaviour holds.
Validation: tests/whispers-places.test.mjs, tests/world-social.test.mjs; client-lint and server-messages pass; related tests: no new failures.


2026-11-22: S3 – the morning step: waking mood and today's plans

app/morning.mjs (migration 036 day_plans, rewindable): once per world day, before its first round, ONE capped call covers only the characters with something going on – a memory of importance ≥3 in the last day or an open plan with Palor due today (at most 6). For each it returns how he woke up (inner state from his previous state and those memories – the "nightly update") and, only when a due plan requires it, a day part he spends at another of his KNOWN places (unknown or invented places are dropped). Day plans sit between today's event and the weekly schedule in computePositions (reason "day_plan", his prompt: "Mára ezt tervezted: …"). The day is marked done even when the answer is unusable, so a billed call is never repeated automatically; a reached cap stops it like any call. After Generative Agents revise_identity / daily planning (Apache-2.0), cut down to what is due.
Interruption: positions are computed per day part from the plans, so when Palor keeps someone past a day part, he simply continues with the next part's plan – no extra mechanism needed.
Validation: tests/morning.test.mjs; related tests: no new failures.


## 2026-11-22: Expression figures stay out of similarity removal suggestions

Owner task “Mimikai képek”: known figure-source imports (`play_asset_sources.target=figure`) and files in Szereplő-alakok are intentional expression variants. Exclude them from near-duplicate grouping, cached review groups and the older visual-similarity API. Rebuild derived groups to clear prior suggestions; do not delete pictures or change canon, labels or character assignments. Exact SHA-256 duplicate checks remain available. Regression coverage: cached mixed/figure-only groups, later figure placement, Windows/portable paths, ordinary scenes/photos and exact duplicates (8 targeted tests passed).


2026-11-22: N1 hidden events, S2 weekly schedule editor, leaving marker, recall benchmark

N1 – app/hidden-events.mjs (migration 037, rewindable reveals): the owner writes a title, a short brief (a sketch, not prose), who it may open with, and a condition tree (all/any/not; leaves: day_gte/day_lte, weekday_in, slot_in, level toward Palor, thread status, revealed + slots_since_gte). Drafts never open; once approved, the first matching event opens in the next scene with a named character, at most one per day part; he gets "MOST TÖRTÉNIK VELED" with the brief, and the narrator sees what is unfolding. An unknown level counts as 0 (not yet acquainted); an unknown leaf leaves the tree undecided (never opens). The optional AI planner is off unless application setting play:hidden-events:planner = on, and it only writes 'proposed' drafts. After Covel story-events conditions.js/select.js (MIT), rewritten. Owner UI: World engine → "Rejtett események".
S2 – app/play/schedules.mjs: World engine → "Heti rutin": a week × day-part grid per character from his places; the proposal reads only his Szellemprofil (weekly routine, habits, occupation) and only his known places, and lives only after the owner accepts it; the previous schedule is kept for one step back; seasonal (month) entries are kept untouched ahead of the grid. Palor has no schedule.
Leaving marker: when a character's reply says he is about to go, the play talk shows it ("🚪 Készül menni: …").
Recall benchmark (tests/recall-benchmark.test.mjs): 200 memories, 20 turning points. Before: topic recall@6 15/20 (misses: inflected short names, lengthened a/e, compounds). Recall words now fold á/é, keep 4-letter words (minus function words), match a short word's inflection and a stem inside a compound: 20/20, unasked 9 of 12 turning points (newest-12: 0), ~6 ms per recall.
Validation: tests/hidden-events, schedules, recall-benchmark, memory-recall; related tests: no new failures from these changes (play-scenes and server-messages fail on another session's uncommitted "shirtless" work, not included in this commit).

## 2026-11-22: "Félmeztelen" content level

Owner request: besides hétköznapi and meztelen(ség) a separate félmeztelen tag. New level `shirtless`
between `non_intimate` and `nudity` (order: non_intimate < shirtless < nudity < sexual_activity), one
list in `app/content-levels.mjs` used by the media director, Play scenes/album, Képműhely, media
review, Új képek and scene-file intake, Szereplőgyár orders, play-asset placement and the MCP tools.
- File-name word `felmeztelen` (also `félmeztelen`; checked before `meztelen`); a `felmeztelen` folder
  in Új képek marks its pictures. It can no longer be a free label.
- UI marks: 🩳, key F in Képműhely and the content queue (1/2/3 keep their meaning).
- Stages: everyday (none) shows only everyday; flirt allows shirtless and nude. Beats (owner, same
  day): a kiss wants shirtless (was everyday only), undress/after nudity, sex explicit; a flirt mood
  (phone pictures) prefers shirtless, nude still allowed. A kiss does not flag a group talk intimate.
- Szereplőgyár shirtless scenes are ordered as `shirtless` (were `nudity`); its "Félmeztelen" option
  is now really shirtless, and "Meztelen" is a separate option.
- Placement gate (owner, same day): shirtless is placed like everyday for every character; only
  nudity and sexual_activity still need `intimateAllowed` (assigned in-scope collection media).
- The world-v1 vision contract is NOT changed. Owner rule (same day): an AI result of non_intimate
  whose evidence says "bare chest" / "bare torso" (also hyphenated) counts as shirtless, applied when
  read (media director, Képműhely, content queue) and to new video stills; never lowers nude or
  explicit, never overrides an owner label, stored analyses are not rewritten. Older video stills
  keep their saved level (their evidence was not stored).
- Existing labels are not migrated: pictures marked nudity that are only shirtless are relabelled by hand.



2026-11-22: adult switch removed; routines with activity and privacy; Palor can catch secrets

Owner: the game is adult from the start; the on/off "Felnőtt tartalom" switch only censored, so it is gone (the settings field is always true; a stored "off" is ignored; the toggle is removed from Play settings). What can happen is still decided by the relationship stages (flirt from stranger, intimate from acquaintance or after a recent intimate moment) and by consent in the scene. Not touched: the collection-origin rule for real-person reference pictures (character-origin intimateAllowed) – that is about whose photos may be used, not censorship.
Routine cells may say what he does there (activity) and who may know (public / private = those close to him, level ≥2 with Palor / secret = only he). The activity enters his prompt and the owner's "Ki hol van"; on the player's screen only public ones, or ones Palor already discovered. When Palor finds him in person at a private (and Palor is not close) or secret routine, the scene opens with "RAJTAKAPOTT" (his own reaction by his nature), he gets a memory (importance 4), and later talks carry "PALOR TUDJA RÓLAD". Discoveries are rewindable (migration 038). The in-app proposal now also reads sexuality, intimacy, attraction, presented self-image and secrets; a proposal written outside the app (POST /api/play/schedules/:id/proposal) is checked the same way and still needs the owner's accept.
docs/GROK_SECRETS_PROMPT.md: Grok proposes 3–5 secrets per character from the existing profile (at least one sexual/intimate, one other, one tied to a place and time so it can be caught), as Szellemprofil proposals for the owner to approve.
Validation: tests/secret-routines, schedules; switch tests updated (intimacy, play-mode, play-stories, scene-images, play-assets); related tests: no new failures.

## 2026-11-22: Missed commitments – personality-specific prompt integration regression

Added tests/missed-commitments.test.mjs: six synthetic male profiles exercise the real talk and save-point HTTP routes against a local mock provider. A saved promise remains open before its deadline, then lapses and reaches the next conversation with the correct attachment/recognition/security/autonomy/low-attachment interpretation and communication style. An accepted missed date carries the corresponding interpretation too. Unknown scales add no invented event reading; other profiles' interpretations are excluded. Both reminders are marked noted and do not repeat on the next turn; the broken-promise agenda also stops repeating. Existing world-audit coverage retains promise fulfilment and rewind checks.

Validation: node --test tests/missed-commitments.test.mjs tests/world-audit.test.mjs tests/character-distinctness.test.mjs tests/play-scenes.test.mjs – 26/26 passed on Windows. No runtime correction was necessary. This proves provider-input construction and state handling, not a live model's response quality. No paid calls, external uploads, live catalogue edits, migrations or application restart.

## 2026-11-22: Character voice survives long-talk summaries (offline regression)

Added tests/long-talk-voice.test.mjs: two contrasting synthetic male profiles, each in person and by phone, take 16 turns (32 stored lines). Every provider request retains the same complete own-profile block, including speech, voice card, behaviour rules, typical lines and four communication scales with their behavioural guidance. Other profiles' voices stay absent. Multiple running-summary updates are exercised; the initial line actually leaves the history window and the neutral summary enters subsequent prompts without supplying or replacing voice guidance. The role/voice instruction stays present. No runtime correction was needed.

Validation: long-talk-voice, world-audit, character-distinctness, profile-prompt and missed-commitments tests: 34/34 passed on Windows. Uses the local mock provider and synthetic temporary databases only; the long-talk regression passes all four scenarios. Live reply style and model compliance remain unmeasured and belong to the separately approved provider-quality evaluation. No paid call, upload, live profile change or restart.

## 2026-11-22: Five living-character follow-ups – measured prompts, evidence-based reactions and narrative pilots

Owner requested the five follow-ups together: 30 conversation situations; more personality-specific event reactions; a complete consequence chain; directed relationship dimensions; three distinct narrative pilots. Implemented as additions to the existing engine, without a new dependency or a paid call. Details, weights, limitations and rollback: docs/LIVING_CHARACTERS_FOLLOWUP_2026-11-22.md.

Conversation baseline: tests/conversation-regression.test.mjs has 10 acceptance checks in person, on the phone and in a group, 30/30 successful. From 200 synthetic memories all three relevant turning points reach the request; the maximum input estimate is 2076 tokens (4096 regression guard, not a universal runtime context limit). It also checks own voice, motives, player agency, explicit-field and private-note boundaries, offstage knowledge, profile separation and the summary fact gate. Group prompts now include each participant's own recalled memories; previously they were missing.

app/social-experiences.mjs and additive migration 039 retain immutable event/conversation/line/memory-bound receipts, method social-experience-v1, personal interpretations and bounded directed changes in trust, familiarity, resentment, loyalty, attraction and boundary respect. Unknown dimensions remain unknown; scores are changes since recorded evidence, not invented canonical baselines. The same save-point call may propose up to three classifications: praise, criticism, rejection, concrete help, respected boundary and the character's own explicitly stated attraction. A conservative local Hungarian phrase whitelist requires the full source line and correct speaker, rejecting questions, reports, future deeds, unsupported classes and guest misattribution. Ambiguous paraphrases abstain. These are initial gameplay heuristics, not measured psychological parameters; canonical relationship texts and overall levels are preserved. No player feeling or reciprocal attraction is inferred. Relationship details expose the known changes and source quotes; 1:1/group prompts receive their own state.

World news retains event, immediate source, meeting and hearing day. Significant evidenced news takes precedence over routine encounter records within the existing caps, with no extra provider call. Heard interpretations remain explicitly hearsay and never change relationship scores. Only a quote already present in the shareable event summary can contribute a heard reaction; no private transcript quote or attraction declaration is newly propagated. Knowledge lookup excludes events or reports from a later world day.

Hidden conditions now support known relationship dimensions and recorded event knowledge; unknown stays undecided under negation. Owner-authored hidden events have an optional private flag, also available in the editor; its privacy follows the conversation event even when the summary model omits the flag. Private and intimate events never spread as news. Existing unflagged events are not reclassified.

tests/narrative-pilots.test.mjs proves the complete firsthand deed -> world meeting -> relay -> different personal interpretation -> later conditional scene chain, with chronology, provenance, rewind and undo. Three synthetic story pilots (everyday conflict, private secret disclosure and approach) each have three tested free-text paths and different later callbacks; no forced romance or invented player consent. Fixtures stay in tests/fixtures/narrative-pilots.mjs and are not installed into the live world. This completes the requested pilots, not replacement of the entire legacy fixed-choice story engine.

Before first migration of an existing database, a local SQLite online backup is integrity- and foreign-key-checked. Logical export/restore includes new receipts, world knowledge and hidden event definitions/reveals. An empty-catalogue restore of the full consequence chain is verified. Rewind and undo restore dimension evidence, hearing records and reveals. The down SQL drops only the derived experience table; an unused additive hidden-event privacy column can remain.

Validation: 63/63 focused tests passed; the final full Windows run had 578 tests, 576 passed, only the two already observed failures in character-orders and scene-images remained (logs: %TEMP%/lu-five-tasks-final-suite-20261122.log). The final chronology/priority/back-up/restore paths are covered by the full run. No real service quality claim, new live characters, canon change, training, upload or paid dispatch. Runtime activation requires an application restart; no live migration has been asserted by these tests.

Deployment verification: checked no active/busy work, requested the built-in restart, then verified the live social_experiences table and hidden_events.private column with a read-only connection. The actual pre-migration backup also passed integrity_check and foreign_key_check on read-back. Live code check: 0 changed files, state ok; home and Play module return 200; running/stuck jobs both 0. No live story fixtures or test conversations were inserted. The feature is active for subsequent normal use; the synthetic tests still do not certify live model quality.

## 2026-11-22: Ordered follow-ups, step 6 – separate face/body review and measured body abstention

Owner requested remaining tasks in order 6 → 1 → 3 → 4. Step 6 adds local independent face/body quality comparison, per-person region selection, current approved-reference/hash/crop checks, and attributed append-only human output reviews. Reviews are never canon promotion; pending reviews expire and are invalidated by changed source bytes or canon revision. The existing face method and existing generation gates are unchanged. No private media is uploaded and no new model is installed. The extra quality table is exported/restored and startup creates a verified local pre-migration backup.

The optional new body measurement path uses the already installed DINOv2-small with aspect-preserving letterboxing (`local-dinov2-small-crop-letterbox-v1`); its scores always need human review. Existing body callers retain their old default preprocessing. A bounded offline read-only run on 12 current approved body references had 11 usable samples, 7 independent same-character pairs and 47 different-character pairs. At 0.8 the hit rate was 28.6%, false-alarm rate 8.5%; at 0.9 there were no hits. This fails to establish reliable body identity; no threshold or writer is enabled. Report outside OneDrive: %LOCALAPPDATA%/LivingUniverse/reports/body-quality-2026-11-22.json. Step 6 remains open for a stronger body method/reviewed benchmark; model installation still needs explicit owner approval. Separate review and benchmark regressions: 8/8 successful.

## 2026-11-22: Random pop-up stories back to the written A–D graph

Owner: the narrative (free-text) request was meant for the main conversations, not for the random encounter stories. Pop-up stories start as their written A–D graph again (`play-stories.mjs` startRun). The free-text narrative director stays installed and runs a story only when the play setting `story_mode` is `narrative` (default `graph`); narrative-director tests opt in to it.
- Same day, owner: under the A–D choices a "Saját válasz…" field lets the player type his own answer. The AI first checks whether it fits a written choice or a later block (`narrative.matchWritten`); if so, a short bridge and the written path continues there. Otherwise a free-text scene continues the story from what already happened (`story_so_far`) and knows the blocks still ahead (`story_nodes`); when it naturally reaches one it returns `rejoin`, the free scene closes with `resume:true` (the story run stays open) and the written story continues from that block. Visited blocks are never rejoin targets.

2026-11-23: Shared narration/world-fact gate verified

Narrator and narrative sources stage typed, source-hash-bound proposals only. Explicit Creator approval creates a private event and validated effects atomically through the same commit gate used by simulation and closed conversation summaries. Receipts prevent double application; changed sources, unknown participants, invalid relationship directions and oversized changes are refused. Conversation memories retain subjective status; no automatic appearance/reference/canon writes. Rewind/undo and export/restore preserve proposals, later approval decisions and receipts. Creator review lives under World engine / Rejtett események. Details: docs/WORLD_FACT_GATE.md.

Owner correction retained: preserve Claude's existing written-story/free-answer behavior; no replacement of the story system and no story-mode setting change. The former two image-related Windows test expectations now match the existing shirtless and stranger-flirt rules. Validation: full current suite 593/593 passing; six gate tests rerun with an additional real isolated restore assertion; synthetic browser approval/rejection checks at 1366 and 375 px pass. No paid calls, private uploads, model installs or live test data. Automatic body identity remains open after the inadequate bounded benchmark documented in docs/VISION_ENGINE.md.

## 2026-11-23: Met on the town street – talk there, not at the destination

Owner: someone met on the way within a town no longer "comes along" to the destination (Feri appeared in Norbi's house). When an encounter brings a person and the destination lies inside a town, Palor stops on that town's street; play state keeps `street_meet` (person, street node, day part) so the person counts as present there; the town map opens with a window (A: talk to him there – the talk opens as a window over the town map; B: walk on to the original destination). No appointment is booked for street meetings. Road encounters between towns without a town destination keep the old behaviour. Also: a written story continued with a free answer plays in the story's own scene, without the characters at Palor's current place.


2026-11-23: Directed NPC-to-NPC relationship dimensions

The shared fact gate now projects optional evidenced interactions from applied/accepted world events into the existing social_experiences table. Six existing kinds, personal weights and score bounds are reused. Both stable-ID participants must be NPCs; an exact full actor/recipient-attributed summary line and conservative speech/action validation are required. Unknown/ambiguous evidence abstains. Help/praise/criticism/rejection/boundary acts affect the recipient toward the actor; explicitly spoken attraction affects only its speaker toward its addressee. No reciprocal feelings, consent, automatic aggregate level, canon or biography changes. Serious events remain pending until accepted; hearsay changes no dimension. No new calls, schema or historical backfill.

Receipts keep source event, quote, optional real memory and world-social-experience-v1 provenance, atomically with the fact-gate receipt. Interaction source hashes include the summary; duplicate application and changed-source replay are refused. Each NPC intention prompt gets only his own directed state; GM context identifies each perspective separately. Creator World / Relationships exposes directed scores and evidence; hidden dimension conditions optionally accept target_id. Rewind/undo and empty-catalogue export/restore verified. Full suite 598/598 passed; real local browser smoke at 1366/375 px passed using synthetic records only. Claude's story system and story settings preserved. Details and narrow recognition limits: docs/NPC_RELATIONSHIPS.md.


2026-11-23: Closing voice reminder in every character prompt (owner)

Against persona drift in long conversations (the model slides back to a generic, agreeable voice because the card is far from the end of the prompt): the last block of every one-on-one and group character prompt now repeats the character's voice, rules and contradiction (app/voice-reminder.mjs), with the line not to become a generic, agreeable helper. Built only from existing card text; the voice falls back to the "speech" field; a character with neither gets nothing (nothing invented). No model call, no data change, no new fields; Palor's own suggested-lines guide is unchanged. Idea after SillyTavern post_history_instructions (character card spec V3); written fresh. Not measured with a live model yet: the drift probe (same probe question before and after a long talk) is parked until real-provider testing. Validation: tests/voice-reminder.test.mjs plus the existing play, prompt and distinctness tests. Rollback: restore app/play-mode.mjs (pre-change copy in 90_BACKUPS/voice-reminder-2026-11-23/) or delete the two appended lines; no git checkpoint was possible this session (the repo's gitdir is not reachable from the sandbox), so commit when convenient.


2026-11-23: Consistency checks, robot player, click-through journeys; people on a town street are met (owner)

Most recent bugs were two screens disagreeing about one fact. app/invariants.mjs holds rules that must always hold (Palor on a real place; nobody lost off the map, shown twice, placed on a stairwell or region, placed on a building instead of a room, or outside the wardrobe world; street meetings, group lines and today's appointments point at real things; a face-to-face talk partner is where Palor is), read through GET /api/play/invariants (read-only). checkReply flags empty, cut, repeated (per speaker) replies, a character writing Palor's lines, and prompt text leaking into a reply. It cannot judge whether a talk feels right.
ops/robot-player.mjs (npm run robot) plays random valid actions on a backup copy of the live world (throwaway sandbox folder, empty media, no MCP/images/gateway) and runs the checks after every step; report in %LOCALAPPDATA%\LivingUniverse\robot-reports. Mock AI by default. --live --max-usd X --i-accept-cost (X ≤ 1 unless --allow-more) calls xAI directly through a budget guard that reserves each call's worst case before sending, refuses past the cap and counts an uncertain failure as spent; the live report keeps the transcripts for the owner to read.
ops/ui-journeys.mjs (npm run journeys) clicks real player paths in Edge on the sandbox (port 4327, mock AI) at desktop and phone width: open Play, travel, talk, refresh mid-talk (nothing sent twice, talk resumes), double-click send (one turn only), wait, the phone page; after every step the checks plus browser console/page errors; a missing button is SKIPPED with its selector, never a silent pass. After Covel's e2e rules (MIT); written fresh.
Owner decision: a character whose day puts him on a town's own street ("Utca"/"Street" directly under a town) is met there: walking inside that town, Palor runs into him in the existing street window (talk / walk on), once per day part each, also when the random road roll picks him. Stairwells and regions remain invalid places to stand. First robot run on a copy of the live world found Serge and Ricsi on "Budapest - street" by their routines; now valid.
Validation: tests/invariants, street-people, robot-player (14 new tests); play-mode/dialog/group/travel/scenes/guests/resume/history/turn-revisions/distinctness: no new failures (play-stories' two connector tests fail identically without this change). Robot: 100 mock steps on the live copy, 0 rule breaks. Journeys and the live robot were not run here (Linux sandbox: no Edge, Windows-only key). Rollback: revert the commit.


2026-11-23: Remaining tasks – schedules, clock consistency, real replies, body trial

Owner deferred perception uncertainty/imperfect recall in favour of reliable basic information handling. Audited 74 active NPCs; filled 44 empty, source-supported weekday cells across nine routines, retained all existing cells and seasonal rules, and added two existing workplace links. Moon Ihan stays flexible by explicit owner instruction. Schedule acceptance now binds source/profile/places/current state and preserves proposals on failure; the editor prevents stale overwrites.

Retain real time + action time (D1), existing routines/appointments/daily/conditional scheduling, and real-day cost caps. Fixed clock cache consistency after rollback/restore and actual clock rewind; undo restores clock and refuses new-branch changes even when game timestamps repeat. No new generic queue or continuous simulation.

Owner-approved synthetic Grok test: first batch $0.0655494 had contaminated fixture history and is invalid as an independent comparison. Corrected isolation regression added; after owner continuation on the additional $0.25 proposal, 25 independent replies completed for $0.0521083. Lexical distinctness is high (0.9337–0.9791) but manual review shows repeated example lines and goals displacing direct answers. No claim of factual quality or before/after improvement.

Expanded DINO body benchmark remains inadequate. Owner approved a local MediaPipe pose/silhouette trial and raised public download allowance to 1000 MB. Pinned artifacts installed outside OneDrive, no private uploads/paid calls/canon changes. Only 5/24 measurements usable, 14 WASM aborts, zero usable positive pairs: not a reliable identity replacement; live pipeline unchanged and body identity remains open. Full suite 618/618 passes. Evidence, costs, limitations and sources: docs/REMAINING_TASKS_REVIEW_2026-11-23.md.

Parallel owner clock decision C was preserved: breaks hold at the next 07:00 unless continuous engine mode is on. Rewind action revisions ignore read-only activity heartbeats while still guarding real clock/story actions. Four logical-day test fixtures explicitly bypass the real-time break cap; live defaults remain unchanged. Combined policy/chronology checks 27/27 passed.

Final combined validation: 621/621 tests passed, including the preserved break-cap behavior, real clock rewind/undo, logical-day fixture chronology and Creator schedule/whereabouts not counting as play. The body scope guard remains an abstention improvement, not a reliable body-identity solution.

2026-11-23: Conversation relevance and bounded next-model trial

Owner requested all recommended work and increased the public download cap to 5 GB (5,000,000,000 bytes). Preserve the character voice reminder and existing story system; current-turn relevance now follows the voice reminder in one-to-one/phone/group prompts, and character agendas wait until the present question/action is addressed. Explicit refusal/disagreement is valid; repeating a card example or changing to one's goal is not an answer. Plans/promises/hearsay remain separate from happened facts and unknown knowledge stays unknown. No private profiles or canon modified.

Grok 4.7's adapter uses supported low reasoning, not unsupported none; 4.3 remains none. This is a configuration repair, not a live model selection change. Owner explicitly approved a frozen 50-request synthetic 4.20/4.7 comparison under $0.90 for 24 hours. The 4.20 arm stopped after one reply when its second outcome was uncertain; no retry/resume. Separate 4.7 arm and honest limitations/results are retained in docs/CONVERSATION_MODEL_REVIEW_2026-11-23.md and local immutable-plan/receipt files.

SAM 3D Body ViT-H remains an offline candidate only. Public pinned source is staged outside OneDrive; its authenticated model-specific access request was submitted by the owner and observed awaiting Meta review. No checkpoint/private-upload/training/canon write or paid GPU call. Windows host has integrated AMD graphics and Python 3.15; upstream recommends Python 3.11 and contains hardcoded CUDA paths despite a CPU demo branch. Access plus actual CPU compatibility and the existing bounded approved-reference trial are required before pipeline/model decisions. Download ledger covers source and prior successful MediaPipe artifacts within the new 5 GB cap. 622/622 tests passed for the conversation changes; quality is assessed from real replies separately.

Frozen v1 Grok 4.7 arm completed 25 replies, $0.14858; current comparison's known cost with the one successful 4.20 reply is $0.15162685, plus the uncertain call's retained $0.01114625 reservation. Exact card opening repetition disappeared, but manual factual checks only passed 1/5 promise distinctions and 3/5 undisclosed-third-party-secret questions. No live model switch. Reviewing those failures exposed a system-prompt contradiction: Palor knowledge was restricted to stored memories/relationships, excluding the message being answered. V2 explicitly includes current speech, treats a spoken promise as an utterance without treating its future fulfillment as done, and elevates response priority into the system prompt. 622/622 tests pass after V2; no additional paid quality run was dispatched. Factual reply quality remains open.

2026-11-23: Corrected v2 model/language comparison completed

Owner requested the first two checks and approved the frozen 100-request plan under $2.20. One real-prompt-builder synthetic base was cloned across Grok 4.20/4.7 and Hungarian/English system/control instructions, with Hungarian profile/card/state/memory/player-message blocks byte-identical and Hungarian dialogue. Same temperature .9 and 2000 output cap; 4.7 low reasoning. All 100 succeeded without retries for $0.46144635. Scores saved with masked labels before unblinding: 4.20 HU promises 2/5, knowledge 1/5 (+2 partial); 4.20 EN 0/5, 2/5; 4.7 HU 5/5, 4/5; 4.7 EN 5/5, 4/5 (+1 partial). General relevance 12/14/15/15 of 15 respectively, with one extra partial for 4.20 HU. No significance/long-turn-memory claim. Recommend configured 4.7 with Hungarian dialogue; English controls did not clearly improve factual quality. Test-only code, no automatic live model or language deployment. Exact plan/rubrics, receipts/costs, source preservation and caveats: docs/CHAT_LANGUAGE_COMPARISON_2026-11-23.md. Two focused harness/guard tests passed.


2026-11-23: Audit of E7/E8/E12 against the external projects, gaps closed; answer-first checks (owner request)

Audit (Generative Agents reflect.py/retrieve.py, Apache-2.0; AI Town memory.ts, MIT; Covel text-search, MIT): E7, E8 and E12 were built as logged on 2026-11-21. Gaps found and closed, all additive, no migration, rewind-safe (new rows, never in-place edits):
- E8b reflection continues instead of restarting (world-social.mjs). Before, the reflection prompt saw only the newest 20 memories and never his own earlier beliefs, so a belief could flip on any batch and a pattern over weeks was invisible. Now the prompt also holds his earlier beliefs with how many memories each rests on (KORÁBBI VÉLEMÉNYEID) and up to five older memories about the people who appear in the fresh ones, most important first (RÉGEBBI, FONTOS EMLÉKEID; by name, no embedding; after GA retrieve per focal point). Each belief may say change confirm/revise/new. A new belief about the same person carries the earlier evidence forward (union, cap 12). Slow change: a belief resting on ≥4 memories is revised only by ≥2 fresh memories unless the answer confirms it; the same for the self-view. Prompt budget 500 → 600 tokens.
- E12b opinions build up and are chosen by relevance. An opinion about the same person or topic carries its earlier evidence forward (a new row). beliefsFor(cid, aboutIds, focus): with focus (the last lines and Palor's message) the opinions about the people and topics that come up go first; without it the order is unchanged. His prompt marks one resting on ≥4 memories "(régóta így látod)". selfView() now also returns evidence.
- E7b recall keeps old turning points reachable (world-engine.mjs recallMemories). Candidates were the newest 300 memories only, so a grudge or worry from weeks ago dropped out once he had 300 newer ones. When the window is full, the twelve most important older memories (importance ≥4) join as candidates and score like any other (recency near zero). The recall weights are unchanged.
Not changed on purpose: recency still fades by rank, not by days (a change would shift every earlier recall test); stories told by others (spread) still carry no importance (neutral 3).

Answer first (owner request, from docs/REMAINING_TASKS_REVIEW_2026-11-23.md):
- app/reply-check.mjs: directAnswer(question, reply, context) – does the reply share a content word with the question, or start as an answer or a refusal (a refusal counts as an answer), and which names or numbers appear that neither the prompt nor the question contained (stage directions and sentence-initial capitals ignored). A screening heuristic, not a quality score: flagged replies are read by hand. ops/distinctness-live.mjs now adds a per-reply "direct" result to the metrics of a real-Grok batch (no new provider call; the earlier receipts are not re-scored here).
- Opening guard: openerLine() looks at his last five replies across conversations (play_lines); if one opening (first three words) came back twice, or is a sentence from his card's typical lines, the prompt gets one NYITÁS line: do not open like this, card examples are style, the first sentence reacts to Palor's message. Deterministic, no model call. 1:1 talk only.
- Agenda wording (agenda.mjs): his aim comes only after he has answered Palor's latest question or act, and must not change the topic. conversationFocus already said so; the agenda line now agrees.
Validation: tests/world-social.test.mjs (E8b, E12b), tests/memory-recall.test.mjs (E7b), tests/reply-check.test.mjs, tests/opener-guard.test.mjs (real talk route, mock provider). Rollback: revert the commit; no data or schema change.
Follow-up (same day): the opening guard reads only conversations that are not rewound (c.rewound_at IS NULL), so retired fixture or rewound talks never shape a prompt; ops/conversation-language.mjs now knows the new agenda wording (its English translation was pinned to the old sentence and failed with UNTRANSLATED_CONTROL_BLOCK). Related suites rerun after both fixes: play-mode, play-group, play-history, play-scenes, play-stream, group-life, play-guests, play-turn-revisions, missed-commitments, long-talk-voice, character-distinctness, distinctness-live, conversation-language, ops-tools, world-audit, world-rewind, hidden-events, director-notes, intimacy, street-people, secret-routines, narrator, world-social, memory-recall, inner-state, reply-check, opener-guard: all passing.

## 2026-11-23: Follow-ups from the first real-Grok batch (owner: "doall three")
- **Reply check tuned** (`app/reply-check.mjs`): "Értem/Sajnálom/Bocsánat/Rendben" count as answers; a question word matches by its first four letters (ráérsz → ráérnék); very short replies are no longer exempt ("Hosszú csend. Fák." is flagged off-topic for a knowledge question); new `inventedPast` flag (tegnap/múltkor/korábban/"már hallottam" when neither the prompt nor the question holds it, and the reply does not deny it); new `repeatedPhrases` (a phrase one character repeats across replies). The old batch report shows both. Still a screen, not a quality score.
- **Boundary and no-shared-past rules** (`app/agenda.mjs`, `app/play-mode.mjs`): when Palor draws a line ("nem szeretnék erről beszélni", "tartsd tiszteletben", "hagyjuk", "ne kérdezz"), the aim block is replaced by `BOUNDARY_LINE` (leave your own aim out, do not repeat the topic). With no memories, an empty history and a stranger, a fixed `NO_PAST_LINE` forbids referring to yesterday or "you already told me". Translated in `ops/conversation-language.mjs` (the boundary line replaces the agenda block; the no-past block is an optional extra, so the control-block count stays 7 + optional).
- **Multi-turn real run** (`ops/sequence-live-guided.mjs`, `Run Grok Sequence Batch.cmd`): 5 characters x 5 scenarios in one conversation each through the real talk route, so the opener guard can fire. Hard ceiling $0.25, worst-case reservation before each call, no retry, exclusive receipt, typed YES; `--mock` runs offline for free. Tests: `tests/sequence-live.test.mjs`, `tests/boundary-past.test.mjs`, additions in `tests/reply-check.test.mjs`.

## 2026-11-23: Fixes from the multi-turn real-Grok run ($0.0957, 25 replies)
- Opener guard compared three words, so "Drága barátom, …" and "hosszú csend …" never matched: now two words, plus a first word used in 3 of the last 5 openings ("Bocsánat").
- The same line now names his own phrases repeated in 3 of his last 5 replies ("a pult mögött"), leaving out words of the topic Palor raised ("a dobozok"). Prefix `FORDULATOK:` when no opener repeats.
- A boundary now holds for the rest of the conversation (no aim pushed afterwards), and the boundary line forbids the accept-then-"de…"-pivot to his own plan (Ernő). English translation updated.
- `questionNote`: later in a talk, when Palor asks something, the question is pinned and the first sentence must answer it (Béla answered the earlier promise instead). Never in a first turn, so the independent batch and the language pilot are unchanged.
- Csaba's terse replies are left alone: that is his card (zárkózott erdész); only his fixed "hosszú csend" opener is guarded.

## 2026-11-23: Second multi-turn run ($0.0785): template answer and checker blind spot
- The question line listed sample answers ("nem tudom"), and 7 of 25 replies then opened with "Nem tudom." – even to a question Palor had just answered himself. The line now asks for an answer in his own words, says what Palor just said counts as known, and forbids inventing events.
- `inventedPast` missed Ernő's "amit tegnap a főnöknek emlegettél": the prompt's own no-past rule contains "tegnapra", which counted as support. Past words now need a whole-word match in the prompt.
- Repeated phrases are named even when the opener guard already covers them ("drága barátom" stayed in all 5 replies, just not as the opener), with "nowhere in the reply" wording.
## 2026-11-23: Foyer entry rooms and direct garden gates

Owner-requested factory and municipal-office interiors use `Előtér` as their entry room, alongside the existing living-room/reception entry names. A factory's changing room can contain its shower room, so movement follows foyer → changing room → showers without a production-floor shortcut. A saved direct street door or garden gate remains reachable from a non-entry room even when the building has a main entry room. Synthetic route and marked-gate tests cover these paths.

The accompanying owner-requested location, yard merge, media-link and schedule edits have private database/tree backups and attributed journals outside the source tree. Originals and stable media IDs are retained; generated backdrops are presentation assets. No paid API generation or canon promotion was enabled.


## 2026-11-23: Seed characters and profile growth from talks (owner, written by Claude)
- **Owner decision:** a character's Szellemprofil fills in automatically while Palor talks with him, for seed characters and for every other character whose profile has gaps. The weekly schedule follows: its empty day parts are filled from what grew, varied over the week.
- `app/profile-growth.mjs`: no extra AI call. The conversation prompt lets a character with gaps improvise an everyday detail that fits him ("KIFORRATLAN RÉSZEID", only job, home, life story, goals, fears, routine, habits, personality; never relatives, a shared past with Palor or secrets). The existing save-point summary call gets a `profile` key for the listed fields; `apply()` fills an empty field or appends to a field that grew this way or holds the seed description. Never touched: owner hand edits, Grok/accepted-proposal text, secrets, appearance, anatomy, the character card, origin, scales. Every write is a profile version with history (`actor: profile-growth`) and a growth log; world rewind takes it back (`world-rewind.mjs`). A refused or bad item is skipped and never breaks the save point.
- `app/play/schedules.mjs` `grow()`: when occupation, residence, routine or habits grew, a background world call fills only the empty cells of his week at his known places (varied, with exceptions; existing cells, seasonal entries and a "flexible" week untouched; previous week kept for undo; an owner edit made meanwhile wins by version check).
- Szereplőgyár `seed:true` ("Mag-szereplő" checkbox): name, a few lines and 1–12 pictures as before; the Grok profile step is skipped; the description becomes his starting life story; ChatGPT makes 2 figures (dressed and shirtless, `alap`) and 4 gallery pictures (2 everyday, 2 shirtless, never sexual) under a `seed_rule` that forbids inventing features.
- Validation: `tests/profile-growth.test.mjs` (unit, rewind, seed order over HTTP, a real talk → save point → profile and week through the mock provider). The Linux run of the whole suite shows the same failures with and without this change (image decoding and Windows-only cases); the Windows suite should be run once after restart. `ops/conversation-language.mjs` translates the new optional block.
- **Shift cycle (same day, owner: Solti Márk):** a schedule may carry `cycle: {start, states:[{name, cells:{<slot>:cell}}]}` that repeats every `states.length` days (`app/play/schedules.mjs` `setCycle`, `entryAt`; route `POST /api/play/schedules/<id>/cycle`, `{cycle:null}` removes it, undo restores). A cycle cell wins over the weekly grid; an empty day part falls back to it. Saving the weekly grid keeps the cycle; `grow()` leaves a cycled week alone; known places include cycle places. Márk's 8-day cycle (nappal, éjszaka, alvó, szabad ×2, start 2026-11-24 so his first Wednesday night is the shared duty with Dezső and Zoli) is in `30_IMPORTS/rutin-2026-11-23/mark-muszakciklus.json`. Test: `tests/schedule-cycle.test.mjs`.
- **Weekly grids (same day):** 60 characters' empty day parts written by hand from their profiles (568 cells, 50 place links) in `30_IMPORTS/rutin-2026-11-23/javaslat-teljes.json`, imported as proposals and accepted after checking that no existing cell changed; each character's previous week is kept for undo.
- **Füves haverok integrálva (same day, owner):** Márk lakása és Ákos lakása Székesfehérváron (a kórház és Palor lakása is ott van; a korábbi „Budapest - …” neveket azonos azonosítóval átneveztem), szobákkal, leírással, a jóváhagyott helyfán. Új szereplők: Ákos, Marci, Szabi, Roli (mag-szereplők; a mag-leírás `POST /api/characters/<id>/ghost/seed`). Helykapcsolatok, kapcsolatok Márkkal és egymással, Márk 8 napos ciklusához igazított ciklusuk (4. nap Ákosnál, 8. nap Márknál, privát cellák), Márk profiljában a tulajdonos leírása (forgó műszak, barátnő, füves haverok, legális fű, Palor hivatalos), és egy jóváhagyott rejtett esemény: Márk meghívja Palort a következő füves estére. A Szereplőgyár mag-rendelése az azonos nevű, kép nélküli mag-szereplőt egészíti ki, nem hoz létre újat.
- **Mag-szereplők teljesen ChatGPT-ből (same day, owner: „legyen automatizálva”):** új MCP-eszköz `create_seed_character` (művelet `seed_create`): név, pár sor, EGY referenciakép (a csevegésben generált), opcionális helyek és heti cellák (szezonális cella `months`-szal, pl. nyári strand 5–9) egy lépésben; a válasz a mag-rendelés, amit a ChatGPT azonnal folytat. A hely-/napirend-írás `playMode.seedLife` (csak létező hely, csak a saját helyein; a szezonális bejegyzéseket a heti mentés megtartja). Háttér-munkás kapcsoló: `POST /api/play/order-worker` (a Márk/Ákos lakás és a Gárdonyi nudi + Nádas a ChatGPT-é). Új hely: Gárdonyi nudi - Nádas (a jóváhagyott fán). Prompt: `docs/CHATGPT_MAG_SZEREPLOK_NUDI_2026-11-23.md`. Tesztek: `tests/seed-life.test.mjs`, `tests/profile-growth.test.mjs` (az MCP-s mag-létrehozás része Linuxon a képdekódoló miatt nem fut, Windowson igen).


## 2026-11-24: New conversation guests also get an intimate portrait

Owner requested a third picture alongside the dressed and shirtless guest pictures,
with the lower abdomen visible like the supplied Zsigmond example and no visible
trouser waistband. The example supplies framing only, never the guest's identity or
body build, and is not uploaded. The existing optional OpenAI guest picture flow now
makes three 1024×1536 medium-quality gpt-image-2 pictures: dressed, shirtless edit,
then an intimate lower-abdomen edit of that guest's shirtless picture. The intimate
prompt preserves his face, age, build and body hair; genitals stay outside the crop.
The checkbox and regeneration confirmation disclose three paid calls. Each stage
gets one attempt; a failed/refused shirtless edit stops the dependent intimate stage,
and a failed intimate edit has no automatic retry or fallback. Separate pending,
done and failed statuses are polled and shown. Intimate scene text selects the
intimate picture, with the existing shirtless/dressed fallback for missing images.
The owner can request a missing intimate picture separately. Saving a guest waits
for pending pictures and copies all successful variants; originals remain intact,
and no picture or description becomes visual canon. Sogni keeps its separately
approved single-portrait flow and never dispatches an OpenAI edit implicitly.

Validation: synthetic play-guests, asset-generation and play-history integration
tests passed; no live image generation, example upload or paid call was made.

## 2026-11-24 — Play scenes: Palor's narration is what happens; scenes keep moving

Owner reviewed a long in-person scene (one partner plus a scene guest) that started well
and then stalled: the partner repeated one demand about ten times, called Palor's narrated
actions "bossing around" and undid them, refused proposed position/role changes, and the
guest echoed his vetoes and repeated his own line word for word. Owner decision: Palor is
the player and also directs the scene, so what he narrates (between asterisks or in the
third person, including what the partner or guests do) has happened; the character reacts
in his own voice and may object afterwards, but does not take it back. The freedom to
disagree (stance rules) covers Palor's words and requests, not his narration. A wish or
veto is said once; a proposed position, role or direction change gets a yes or a
different next step from the character, never a hold on the current one.

Supporting fixes: the per-turn `scene` line records facts, not the character's stance (it
was feeding his refusal back as "where the scene stands"); the "long talk, start closing"
note no longer appears inside a flirt/kiss/intimate scene; guests get their own
last-lines guard, a talk-wide tic check and an explicit will of their own; the
character's whole-scene repeated formulas are named each turn; at most one suggested
Palor line asks the partner what he wants; and the opening-line guard no longer counts
guest lines as the character's own. Prompt-only, no model or provider change.

Reconciled the same day with the earlier rules it touched, choosing what keeps the project
coherent: (1) Consent (2026-11-10 "the character may refuse", 2026-11-22 "consent in the
scene") stays: joining a scene is his choice, and a narrated act that crosses a limit written
in his profile may be stopped once, briefly, with what he wants instead. A mood, a stance or
an earlier "no" in the scene is not such a limit, so the veto loop stays closed. (2) The focus
rule "a claim you hear is not a proven event" is scoped to claims about the past or other
places, not narration of the current scene. (3) The "Lassíts" pace button outranks moving on.
(4) Save-point summary fact rules record narration as events, never as "bossing around"
(Dani's memory had learned "Palor parancsolgat" from narration). (5) Group scenes get the
same narration rule in the third person. Stance (E5) and the autonomy appraisal stay: he may
feel and say that he dislikes a narrated act; he just does not undo it.

Validation: synthetic tests/scene-flow.test.mjs; test-only English translation and source hash
in ops/conversation-language.mjs updated; one missing Hungarian server message (character-orders
picture check) added so the full suite passes 678/678. No live AI call was made; existing
memories from the reviewed scene were left unchanged.

## 2026-11-24 — Play: Palor's suggested lines rebuilt (slots, filter, Palor-side call)

Owner: "the recommendations are still shit". Measured on three real talks: 36 of 138
suggestions asked the partner what he wants, 23 hedged, 6 spoke about Palor in the third
person, the average was 19 words against a 16-word rule, and the player typed his own line 31
times versus picking 12. Cause: the partner's model wrote them as an afterthought of its own
reply, from the partner's side. Owner chose both steps.

Step 1 (no extra cost): fixed slots in CHOICE_RULES (narrated MOVE, direct LINE, bolder TWIST),
with heat-dependent examples (intimate mode, an intimate guest scene or a sexual beat; the
reviewed scene was fully sexual while still in normal mode). The player's own typed lines
(not picked suggestions) go into the prompt as the style model. app/play/suggestions.mjs
judges every candidate deterministically: drops ones that hand the decision back, name Palor,
run over 24 words, duplicate another or repeat a line from the last turns; hedging and length
over 16 words cost rank. The narrated move goes first; the list is never padded with a
wrong-voice line. On the reviewed scene this would have dropped 43 of 108.

Step 2: after the reply is saved, one short extra call (purpose play, under the same daily
cap) writes six candidates from Palor's side – his card and voice, the player's own lines, the
scene facts and the last lines including the new reply – judged the same way; at least two
survivors replace the reply's own. Any failure, cap or useless answer keeps the reply's own;
it never fails the turn and never retries. Play setting palor_suggestions: 'auto' (default:
on with a real provider, off with the mock AI so request-order tests keep one call per turn),
'separate' (always) or 'inline' (off; the guided live sequence harness pins this so its
one-call-per-turn budget holds). The streamed reply text still appears at once; the final
view with suggestions arrives after the extra call. Group scenes keep their own suggestions.

Validation: tests/palor-suggestions.test.mjs, updated narrative-pilots expectation (the line
Palor just said is no longer suggested again; order not asserted), test-only English copy and
hash; full suite 683/683. No live AI call was made.

## 2026-11-24 — Dani's stored stance from the mosdó scene corrected; automatic intimate mode

Owner approved both. (1) Data correction in the live database (backup first:
desktop-catalogue/backups/before-dani-reframe-2026-11-24.sqlite, integrity checked). The
save point of the reviewed scene had stored the old "Palor kept bossing me around" reading
in five places that feed later prompts. Dani's current mood also wanted Palor "to obey" and
expected "an apology or obedience", which would have become his goal for the next talk.
Rewritten as plain facts of what happened, with no invented detail:
- Dani's and Palor's memory of the scene: version 2, with a revision row, actor `owner`;
- a new current mood row for Dani: "felvillanyozott", no wish for obedience, no grudge; the
  old row is kept;
- the talk's saved summary, which also feeds shared history and "learned", plus a
  `correction` marker;
- the world event's summary and its `intimate` flag (true; the scene was sexual).
Dani's "no" to topping Béla is kept as a fact. The transcript, turn states and the
fact-commit audit record are unchanged.

(2) Automatic intimate mode: that scene was fully sexual but stayed in normal mode (beats capped
at kiss, no pace buttons, kiss-level pictures). When closeness allows an intimate scene, an
in-person reply now says whether the scene became sexual (the guest prompt already did), and
the talk switches like an explicit start. A talk the player stopped with the stop button never
re-enters by itself. Phone talks, strangers and shared activities are unchanged.

Validation: tests/scene-flow.test.mjs (auto mode); full suite 684/684. No live AI call.

## 2026-11-24 — Reply guard (enforced anti-repetition) and a Codex research brief

Owner asked for a patch so the repetition cannot recur, beyond prompt rules. app/reply-check.mjs
`replyIssues` checks every finished in-person reply deterministically: a near-copy of one of his
last four replies, a sentence he already said twice in this talk, or two or more of the scene's
tics at once. Guest lines are checked against that guest's own lines. On an issue, the same
prompt is sent once more with a JAVÍTÁS note naming the issues, and the version with fewer
issues is kept. It is never a retry of a failed or uncertain call, never more than one rewrite,
it stays under the daily cap, and any error keeps the first version. Calibrated on stored talks:
it would have fired on 16 of 36 replies of the stuck scene, from the 8th reply on, and never on two
normal talks. Play setting reply_guard: 'auto' (default: real provider only, so mock-AI tests
keep one call per turn), 'on', 'off'; the guided live sequence harness pins 'off'. The streamed
first version is visible while it arrives; the final view shows the kept version.

docs/CODEX_KUTATAS_ORGANIKUS_BESZELGETES_2026-11-24.md: a research-only brief for Codex to find
GitHub mechanisms for livelier conversations (novelty, pacing/director, initiative, player
authority, multi-character turns, suggestions, memory without stance-lock, offline liveliness
metrics), with licence rules, no installs, no uploads, and a report format. No implementation.

Validation: tests/scene-flow.test.mjs (guard: one rewrite, better version kept, no-better
version kept as first); full suite 685/685. No live AI call.


## 2026-11-24 — Conversation flow: reversible intentions and usage-aware tactics

Owner asked to prefer a coherent, tested solution and reusable working code over isolated prompt patches.
Added app/conversation-flow.mjs and an MIT-attributed JavaScript adaptation of Yarn Spinner's
BestLeastRecentlyViewedSaliencyStrategy (pinned d2cf8cc5) in app/vendor/yarn-saliency.mjs. No package
or C# runtime installation and no GPL/AGPL code reuse. Conversation-local cue/offered/addressed/closed
state is persisted in memo_json with current-speaker/exact-quote checks; it is never a canon,
consent, memory or relationship-score write. The selected reply and flow commit atomically;
one-to-one undo restores the previous snapshot. A model cannot reopen a closed intention.
The one-time cue is not evidence that a request was spoken. Main-call flow metadata provides the
semantic labels; missing/incorrect new labels cannot be solved perfectly by deterministic code.

The same lifecycle reaches one-to-one, phone, guests and true groups; group address/least-recent
selection is retained. The existing one-rewrite budget now also checks known-intent re-offers,
including groups, and receives the original draft. Invalid repairs keep the valid first response.
Player-side suggestions receive settled requests. Agenda selection now respects the same 21-day
wish horizon as state rendering, and group agenda suppression receives player boundary context.
Recent history counts complete player exchanges (10, 18000 characters) rather than 20 speaker rows;
the flow prompt is capped at 4800 characters. Output budgets reserve metadata within existing daily
caps, without a new mandatory call. No paid or uncertain-call retry is enabled by this work.

Validation: 698/698 Windows tests passed, including new 30-turn HTTP/undo/restart and 26-turn group
fixtures, shared guest/group rewrite budgets, evidence isolation and bounded prompt checks.
The 30-situation acceptance fixture estimates at most 4370 input tokens (updated fixture ceiling
4608); this is not a universal runtime cap. No live Grok call, profile/character creation in the
live catalogue or live memory correction. Details and limitations: docs/CONVERSATION_FLOW_2026-11-24.md.

Activation: after 0 busy/running/stuck work, used the built-in restart and verified a new process,
0 unloaded source changes and HTTP 200 for home and Play module. No new application error since
restart. No live conversation or paid model test was dispatched.

## 2026-11-24 — Outcome feedback, revisable impressions and real Grok validation

Follow-up audit separated a background goal from a request and an actual attempt. Added a bounded,
conversation-local attempt/outcome ledger: one terminal result per attempt; exact current evidence,
goal relevance and conservative realized-completion checks. A greeting is not an attempt, a future
promise is not completion, and a refusal/topic mention cannot automatically re-cue an agenda.
Trait-sensitive tactic selection uses those observations without changing canonical traits.

Paraphrase review stays within the existing single shared rewrite allowance. Invalid flow metadata
cannot suppress review, and a repeated verdict must cite and replace a supplied request span.
Uncertain, capped or truncated review cannot cause an extra retry. Semantic labels remain model
interpretations: exact quotation is evidence of wording, not proof of the interpretation.

Authored story briefs now retain reversible per-scene satisfaction in memo_json, stop prompting
when their existing exit is satisfied, and exclude stale moved stages. Permanent advancement and
serious-exit owner gates remain unchanged. Groups receive the same local progress and save-point
classification. Belief revision no longer inherits contrary evidence; explicit repair resolves
one linked grievance without automatic forgiveness/trust/attraction. Psychological profile fields
require observations from two conversations regardless of a model-supplied fact label.

Owner explicitly authorized paid Grok tests. Synthetic-only trials exposed a system response-schema
omission and a repeated instruction to finish ordinary conversation after 14 transcript rows.
Both response schemas now include the state arrays; the arbitrary length-driven closure and
invented time-of-day hurry/busyness were removed. Real commitments and voluntary leaving remain.
The paid trials also reproduced semantic role loops despite passing software tests; do not claim
that those tests establish enjoyable conversation or that this work fully solves model behaviour.

Validation: final Windows suite 730/730 passed, no skips; 30-situation prompt fixture maximum 4591
estimated input tokens, ceiling 4608 (not a universal runtime cap). Built-in guarded restart at
19:02 Budapest, new PID 9768, zero unloaded changes, home and Play module HTTP 200. Model choice
was not changed by activation. Paid results, limitations and receipts are documented in
docs/CONVERSATION_MODEL_VALIDATION_2026-11-24.md; no live catalogue profiles or memories were edited.

Paid result: 108 accepted synthetic turns, 119 provider calls (108 main + 11 optional reviews),
estimated actual total $0.98711805, no failures, truncations or retries. Initial 4.20: 58 turns;
corrected 4.20 and 4.7: the same 25-turn blunt-character script each. Corrected 4.20 still repeated
tools/solitude; 4.7 retained his voice while answering difficult questions, developing disagreement,
respecting refusal and accepting a distinct tea invitation. Its attempt/refusal and authored
question exit were correctly persisted. It still invented an unrecorded past incident; no claim
of perfect grounding, long-term personality learning or adult-content compatibility is made.

After completing the comparison, set the conversation model to grok-4.7 through the existing
settings route and verified the provider/model read-back. Hungarian remains; daily cap remains
$2; background model remains grok-4-1-fast-non-reasoning; world engine stays disabled. This uses
the owner's instruction to make the necessary improvements and explicit paid Grok authorization.
The earlier matched short-reply pilot also preferred 4.7. Tradeoff: in this one long-scene sample,
median complete response was 20.74s versus 2.57s for 4.20, with about twice the observed cost per
turn. Full-response HTTP timing does not measure production streaming time to first text.

## 2026-11-24 — Owner-selected local JoyCaption and WD Tagger

Owner explicitly requested both tools after the public-project comparison. Installed pinned
JoyCaption Beta One Q4_K_M plus its F16 projector and WD EVA02-Large Tagger v3 locally,
with KoboldCpp v1.125.1 CPU and the existing onnxruntime-node 1.22.0/sharp runtime.
All five public artifacts (7,152,456,706 bytes) passed pinned SHA-256 checks and remain
outside OneDrive/Git. No private upload, paid API, training, remote or collection backfill.

Képműhely / Javaslatok now has a finite local-analysis action capped at three explicitly
listed media IDs. CLI plans support up to 25 explicitly selected stills. Plans bind IDs,
paths, bytes, prompt, model revisions and settings; runs serialize through a local lock.
WD runs/releases first; JoyCaption runs temporarily on loopback only and is stopped after
the batch. Refusals/failures never cause a rewritten prompt, model fallback or automatic
retry. Independent completed WD output survives a caption failure with a partial status.

Descriptions remain English and WD scores/tags are separate unapproved observations.
Pretrained character-name classes are suppressed. A WD rating never becomes a Living
Universe content/activity verdict. Existing Luna captioning, face/body identity, review
records, references and canon remain separate. Local output neither satisfies the existing
paid-caption task nor enters the media director as a verified Hungarian scene description.
Imports use existing caption-overlay export/restore support and a verified pre-import backup.

Validation: 747/747 Windows tests passed; eight focused checks also passed after the last
explicit-selection guard. Real sharp preprocessing has a regression test after a development
control exposed resize/extend ordering; no private picture was processed with that defect.
Public dog control: WD identified dog/text/no-humans; its confident breed tag was wrong.
JoyCaption returned a caption in 60.955s but invented snow and a date. These controls prove
runtime operation, not reliable content accuracy. No local accuracy threshold is approved.

One finite local catalogue trial, exact selection hash
3f4a3139a61ad1223840eca716b8e7182594270edafc32f5debfe32f315d280f,
used three already classified shirtless/nude/explicit images. All three completed and were
imported as supplementary observations after backup, with no refusal or retry. Caption times
64.086, 62.726 and 60.584 seconds; total job approximately 246 seconds including setup and
import. This is not a reviewed adult-scene quality benchmark. Database integrity passed;
before/after hashes of all 309 canon rows, 1307 review documents, 2498 depictions and 94
character records matched. Originals and character/reference links were preserved.

Guarded restart activated the controls with a new process and no unloaded code changes.
Public sources, pinned versions, operation, limits and recovery are documented in
`docs/LOCAL_MEDIA_ANALYSIS.md`; private plans/reports/verification receipts stay in AppData.

GitGud access correction: the web reader returned only the Explore heading/footer and could
not open its API, but a direct read-only request from this PC to the public projects API
succeeded (HTTP 200). Earlier research had not tried that direct route; there was no established
site-wide access failure.

## 2026-11-24: Scene clothing continuity

Owner requested clothing continuity after the GitGud project review. Implemented an
independently written, evidence-gated conversation clothing state, stable actor/garment
IDs, removed-item locations, explicit coverage, prompt reminders and a read-only Play
panel. Covers one-to-one, groups and temporary guests; excludes phone conversations.
Unknown underlayers remain unknown; clothing never changes profile/canon or supplies
consent. Existing one-to-one undo, export/restore and restart preserve state. No global
wardrobe or group undo was added. No GPL code/assets copied.

Validation: 756/756 Windows tests passed; synthetic browser panel expanded correctly.
Guarded restart loaded the code (doctor: zero changed files, zero running/stuck jobs),
and both static modules returned HTTP 200. No paid live-model trial or private upload.
Model extraction and conservative language guards remain fallible. Implementation,
limits and pinned public research sources: docs/CLOTHING_CONTINUITY.md.

## 2026-11-25: Shared occasion history inspired by MoreLovinLibraryReworked

Owner requested implementation or usable ideas from the public mod. Independently
implemented per-partner recorded-scene totals and first/latest source-linked occasions
in Play's relationship details. Includes exact group participation, phone separation
and intimate-marked one-to-one scenes. Fixes the old detail list's missing group talks
and lost intimacy marker after a mode change. No sexual-act/role/virginity inference,
no pair intimacy attributed from group membership, and no first-ever biography claim.
The source remains existing closed, non-rewound Play conversations, not copied events
or a mutable statistics ledger. Participant card fields remain unchanged.

No third-party code/assets/dependencies copied, no model call or private upload, no
canon or relationship-level writes. Source revision, scope and implementation:
docs/SHARED_ENCOUNTERS.md. Full Windows validation: 757/757 tests passed.

## 2026-11-27 - Hungarian everyday Play dialogue on OpenAI

The owner selected GPT-5.4 mini (gpt-5.4-mini-2026-03-17, reasoning none) for everyday Hungarian Play dialogue and authorized its scene and character text with a shared USD 4 daily cap. The scoped English six-call pilot had a 4.14 s median to first readable text and cost USD 0.00144. Ordinary turns use inline Palor suggestions by default. The configured Grok model handles intimate dialogue and the existing world and summary paths keep their own routing.


## 2026-11-27: Idea 7 — ordinary bodies and appearance continuity

Owner selected idea 7 first: preserve each man's established body, age, facial features and body hair, with scene-grounded presentation. Play pair/group prompts now carry shared continuity guidance and Palor's public appearance summary, without his private profile. Group budget reduction retains each participant's appearance summary up to 700 characters, including legacy fallback while respecting explicit empty overrides. Explicit anatomy remains gated as before. Figure and scene-image prompt templates carry equivalent body guidance; reference-based scene prompts now include both participants' supplied approved appearance notes. Temporary posture, rumpled clothes, perspiration and tiredness must follow established activity; unknown traits stay unknown. This is prompt guidance, not measured identity enforcement or a new body simulation. No canon/profile writes, media regeneration or paid calls. Verification: 13 focused tests passed (body-continuity, profile-prompt, figure-folder-references, play-mode, play-group, play-group-picker). Live model output and a running-app restart were not verified.


## 2026-11-27: Ideas 4, 8 and 9 — courtship, places and NPC invitations

Owner requested these three next. Play derives brief flirting-performance cues from known directness, extraversion, sarcasm and attentiveness scales; missing traits remain unknown. Shared instructions preserve individual voice, allow friendly attention without implied attraction and respect rejection. Pair and group prompts use the actual place, activity and existing shared-activity catalogue. Phone prompts never imply physical company; invitations, relocation and programs remain proposals until accepted through existing flows. No new personality facts or map locations are written.

NPC phone initiative uses the existing world-agent call and invitation UI. Play settings offer off/rare/normal/frequent invitation rates. Respectively: no invitations; 1/day across the cast with a 4-day per-character gap; 3/day with a 2-day gap; 5/day with a 1-day gap. Friendly familiarity (level 2), no pending invitation, and at least three days since a declined appointment's date are required. Schedule/location availability is checked before offering and again before committing; acceptance retains its existing availability recheck. Commit-time rate checks prevent concurrently computed actor proposals from overrunning the global cap. Declining adds no relationship penalty. Existing daily message caps remain. This does not enable the world engine or create new paid calls; NPC invitations require a running world engine.

Prompt guidance was compacted and shared group context is emitted once. The conversation fixture's old 4608-token guard already failed without the new courtship/place guidance (maximum 4897 estimated tokens in an isolated comparison). The updated finite fixture ceiling is 5500; measured maximum after this work was 5114. The test-only English comparison translator covers the added instructions explicitly and retains source-data protection. No live model validation or app restart was performed.

Verification: full run 825/827 passed; the new untranslated-control failure was then fixed and all 36 language-comparison/conversation-matrix/lifelike checks passed. The remaining pre-existing schedule-cycle failure expects a different validation-error phrase (also reproduced in isolation). Phone/history/turn-revision/rewind/long-voice follow-up: 9/9 passed. Headless Edge checked invitation-setting selection, persistence after reload and fit at 1366 and 375 pixels with no page errors; screenshots were saved outside OneDrive in the temporary lu-lifelike-ui-kFCGkA directory. Existing media/canon remain unchanged.

## 2026-11-27: Unified Play conversation closeup

Owner accepted the preview and requested implementation with scene-dependent clothing.
In-person room conversations now use one automatic closeup with bottom speech bubbles
and controls. Removed the chat/dialog view switch and both alternate chat feeds;
legacy talk_view settings no longer change this UI. Scene photos/clips share the same
bubbles. Prior automatic photos yield to a changed outfit or posture. Phone messaging
and conversation history remain available.

Camera framing uses existing actor-specific sprites and room poses, preserving source
pixels and aspect ratios. Recorded clothing selects existing outfit rows; accepted
response moods select expressions. No image generation, private upload, new reference
approval or canon mutation. Missing garment/pose variants still require suitable assets;
this does not render arbitrary garments or guarantee photographic fidelity. Groups keep
the joined cast; hiding/ending the talk restores the room. Actual dialog/viewport size
keeps the face area separate, with scrollable long replies and a visible composer.

Validation: 113 targeted tests passed; 24 focused tests rerun after final changes.
Existing dialogue browser journey passed at desktop/mobile sizes. Read-only browser
checks with Mark's existing local images covered outfit changes/redressing, expressions,
seated pose, long replies/drafts, photo invalidation, history, minimize/resume/end and
synthetic group layout at 1366x800 and 390x844. No live messages or model calls.
Manual check: node ops/verify-play-closeup.mjs [--served], using the current room's actor
with dressed/shirtless rows; browser writes are intercepted. Screenshots/reports stay
outside OneDrive under LOCALAPPDATA/LivingUniverse/ui-shots/closeup-*.
Guarded restart succeeded; new PID 9496 served the changed modules/CSS, zero unloaded
changes and zero running/stuck jobs. The --served browser check passed after restart.

## 2026-11-30: One-click Sogni picture orders (owner)

The owner does not want a separate price step or prompt view: orders are placed knowing they are
paid, and an exhausted balance comes back as a provider error. The Play picture dialog
(snapshot and figure orders) now has one explicit "Kép készítése" button whose label states
that it sends the prompt and references to Sogni and starts a paid run. That click is the
upload and cost acknowledgement: the client prepares the plan, takes Sogni's quote,
approves and submits in one go. The quote is still taken and stored; a price rise since the
quote still starts (owner, same day), and the provider
re-checks only the configured capacity ceiling before charging. Uncertain or failed
billed outcomes are still never retried, resumed or reworded automatically; "Újabb kép"
is a new order from a new click. Stopped runs now show the provider's own reason.

## 2026-11-30: Sogni snapshot prompts carry a Grok scene description, not the dialogue (owner)

The owner asked that conversation snapshots sent to Sogni contain a description of the scene
instead of the raw Hungarian lines. When a snapshot order is prepared (not when the picture
panel opens), the Play Grok model (the world engine's capped `ask`, purpose `play`) writes a
short English description of the latest moment from the talk summary and last eight lines
(`app/scene-description.mjs`). The description replaces both the summary and the lines in the
prompt. It must stay faithful: every act and each man's attitude as the lines show it,
refusals included; nothing added, softened or hidden. Too long, cut or empty answers are an
error and are never trimmed. If Grok gives no usable description, the order stops before any
Sogni plan or upload, and the dialogue is not sent instead. This is not a way around a
provider refusal: declined pictures are still never reworded or resubmitted automatically.
Other prompt views (manual Grok/ChatGPT prompts) keep the lines.
Owner addition (same day): the description always states each man's clothing below the waist;
trousers opened or pulled down for a sexual act are written as down around his ankles, or off
when the lines say they were taken off, never half on.
Correction (same day): one live description dropped a refusal (only "tense posture"), so Sogni
accepted a scene it had declined with the dialogue. Grok now also answers a separate yes/no
`refused` (either man refused, resisted or asked to stop and has not since agreed of his own
will in his own words; giving in, silence, "it is a mistake" or the other man narrating that he
stops resisting is not agreement). A missing answer is an error. When it is yes, a flirt or
intimate snapshot stops before any Sogni plan or upload.
Owner clarification (same day): a Pákozdi snapshot was stopped because "not so fast" was read
as a refusal. A wish about pace or manner while the contact goes on (slower, gentler, harder,
deeper, a short pause, a change of position) is not a refusal, objection, resistance or stop
request, and alone it never sets `refused`. Refusing or ending the contact itself, saying he does
not want it, or resisting it still does.

## 2026-11-30: Local save of finished pictures is automatic; snapshots show at once (owner)

The local save (staged provider result -> catalogue) retries on its own after an error
(3 s, 10 s, 30 s, 60 s, 120 s) and runs again a few seconds after app start for every run left
in 'generated'. It reads only the staged result file, so it never calls or charges the provider;
the run's error code is set only when the retries are used up. The picture dialog keeps polling
while the save runs instead of offering a button. A snapshot order with a single output is
placed without a choice click, and the Play view shows the new picture at once in photo mode,
in place of the sprites, until the photo button turns it off. Several variants still wait for
the owner's pick.

## 2026-11-30: Resistance gives way in a physical scene (owner)

After the Pákozdi living-room scene (he said "Vedd ki" / "Szállj le" / "ez hiba" in nearly every
reply while letting everything happen): a contrary character's first refusals stay in character,
but they do not loop. `app/play/yielding.mjs` counts his own refusals and desire denials in the
current talk (in-person, physical scene, closeness above 'none'). After the first one the prompt
asks for the inner fight in his voice instead of repeated stop commands; after two (three when
agreeableness <= 3) he decides by his own desire: he gives up the fight and says in his own words
that he wants it, then takes part actively; or, if he really does not want it, he ends it or
leaves. "Says no but lets it happen" does not continue. For four replies after his last refusal a
note keeps him from relapsing; a relapse asks again. In such a scene his explicit profile part
(his own desires) is in the prompt even below intimate closeness. Profile limits, Palor's stop
and the snapshot `refused` rule are unchanged.

## 2026-11-30: Base rule: the characters want it (owner)

Living Universe is a fantasy game and the owner wants no sexual violence in it. Base rule for
every character (play/rules.mjs WILLING_RULE, in the flirt, intimate and hostile closeness
rules): when Palor approaches sexually, the character wants it and says yes, in words or
wordlessly with clearly willing, active body language. He does not refuse it and does not endure
it silently, frozen or unwilling; a silence comes from enjoyment. Profile preferences shape what
and how, not whether. Palor's own stop is always respected. This replaces "ha nem akarod, nemet
mondhatsz" (intimate) and the "only if you want it too / you may say no" clauses (flirt,
hostile). The image-side refusal check above stays: with this rule it does not fire in new
scenes, and a talk that already contains a refusal is still not pictured sexually.

## 2026-11-30: Tension (level -1) opens intimate mode; resistance net follows the base rule (owner)

Owner answer after the Pákozdi scene: a sexual scene at level -1 ("feszült") also switches to
intimate mode. `intimacyStage` now returns 'intimate' for levels <= -1 as well (-2 keeps the
hostile tone, -1 uses the normal intimate rules with the tense voice of LEVEL_STYLE), so the
auto intimate switch, pace buttons, intimacy arc, explicit profile part and intimate pictures
open there too. Strangers (level 0) still only flirt. The resistance net above
(`app/play/yielding.mjs`) is aligned with the base rule written the same day: its notes no longer
offer ending the scene or leaving as the way out of a refusal loop; after the first refusal his
reluctance is voiced as his pride fighting his own desire, and after two (three when
agreeableness <= 3) he gives up that fight and says in his own words that he wants it.

## 2026-11-30: Palor's suggestions keep the sex roles (owner)

Owner report on the Pákozdi scene: Pákozdi was inside Palor, yet the suggested Palor lines read as
if Palor were inside Pákozdi ("*még erősebben nyomom a farkam beléd*", "Érzed, hogy teljesen
benned vagyok?"): the partner's own first-person lines were put into Palor's mouth. In a hot
scene (intimate mode, a sexual beat or an intimate guest scene) both suggestion writers (the
reply's own `choices` and the separate Palor-side call) now get ROLE_RULE
(`app/play/palor-voice.mjs`): who penetrates whom, who is on top or below, and who does what to
whom stay exactly as the lines and Palor's narration show; Palor's third-person narration of the
partner's act ("*X keményen dugni kezd*") is X's act; what the partner does to Palor is written
from Palor's side ("a farkad mélyebben csúszik belém"), never by copying the partner's own lines;
a role swap only comes as a narrated LÉPÉS that says so. The Palor-side call also first states the
current roles in one sentence ("roles", not shown) before writing the choices. Outside a hot scene
the prompts are unchanged, so the language pilot's fixed prompt and hash stay as they are.

Second report the same evening ("Még mindig szar": Pákozdi on top in missionary, Palor below
with legs apart, Pákozdi inside him; suggestions must always be Palor's own acts). Causes found
in the live talk: (1) inside an intimacy arc the Palor-side call did not run at all (an
uncommitted `!arc` condition), so the partner's model wrote Palor's suggestions and mirrored its
own acts; (2) the intimacy continuity kept "felette térdelek" (Palor riding, much earlier) as the
"verified" pose, because the narrated-pose reader knew "fekszem" but not the colloquial
"fekszek", so "*…az ágyra dönt, háton fekszek…*" never replaced it, and the partner even replied
"alattad". Changes: the Palor-side call also runs in intimate scenes (still not when Palor
stops); the pose reader accepts the -k forms (fekszek, lefekszek, elfekszek, megtámaszkodok) and
ráülök/felülök; the saved pose is labelled as yielding to newer lines or Palor's narration;
ROLE_RULE adds that every suggestion is Palor's own act with Palor as the subject, never the
partner's act (when the partner is inside Palor, Palor's act is lifting his hips, opening his
legs wider, gripping the partner's back or a moan, not the penetration).

## 2026-11-30: Body-position tracker for sex scenes (owner)

Owner request: "build an efficient position tracker" after the Pákozdi scene ran with the roles
flipped. `app/play/body-tracker.mjs`: no extra model call – in a hot scene the Palor-side
suggestion call (already running after each reply) first fills "body" (per person: posture from a
fixed list, relation to the other, what he is on, legs, hands; contacts: who does which act with
what to whom; the position name), then writes the choices from it. Every person entry and act must
quote the scene lines word for word, names must be people in the scene, unknown values are
dropped, and with nothing grounded the previous state stays; an explicit empty act list means they
separated. The state is stored in play_conversations.memo_json.body (written only if the turn still
exists) and is read by the partner's next reply ("TESTHELYZET MOST", Palor's narration of the turn
still wins), by the suggestions and by the Sogni snapshot description ("tracked_body_position_hu").
While a state exists the older narrated continuity poses are left out of the prompt copy. The
"Testhelyzet" panel (above the clothing panel in every intimate scene) shows it and takes the
owner's free-text correction (POST /api/play/conversations/:id/body), which is the authority until
the next grounded update. Scene state only: never canon, profile or consent. Not yet in group scenes
or with palor_suggestions 'inline'. Proposals for richer scenes, with nothing changed on consent or
censorship: docs/SZEXJELENETEK_JAVASLATOK_2026-11-30.md.

## 2026-11-30: Anatomy and camera in explicit snapshots (owner)

Owner report: reference-conditioned Seedream pictures keep the faces well, but penises merge, point
the wrong way and change size, and penetration is drawn outside the body. The prompt of the reported
picture was 5,199 characters and the act started at character 4,076 (the rest identity and long
appearance notes); the act was one sentence, and the camera was "at eye level", where a raised thigh
hides the point of entry. In an explicit (intimate-stage sex/after) snapshot `scenePrompt` now puts,
right after the identity line: the moment, the explicit-content line, the scene description and an
anatomy block (`explicitAnatomy`): exactly one penis per man, each at his own groin, never merged,
doubled, floating, cut off or swapped, each keeping the size and shape of his own body reference;
the tracked acts in English (play body tracker, e.g. "X penetrates Y's anus with his erect penis:
the point of entry is clearly visible…"), the receiver's own penis kept separate and visible, and a
camera that shows the act (side view at hip height for penetration, side profile for oral, else an
unobstructed angle). The long appearance notes follow and are the part the 5,800-character Seedream
limit trims. Everyday and flirt pictures are unchanged. No model, cost or consent change. Untested
with a live paid run.

## 2026-12-01: Local anatomy count on explicit snapshot variants (owner)

The owner asked to install the proposed local checker. NudeNet v3.4 `640m.onnx` (notAI-tech,
AGPL-3.0, used locally only) was downloaded from the project's GitHub release asset (103,538,690
bytes, the published size; SHA-256 04fe3d77980780c1f8297dc6d7f942fd5b3abe6942a188f742a85241e4f634eb)
into %LOCALAPPDATA%LivingUniverseision-localmodels
udenet. It runs on the existing local
onnxruntime-node and sharp (about 0.3 s a picture on CPU); nothing is uploaded. When a sexual-activity
snapshot order finishes, every variant gets one count of exposed penises (overlapping boxes of one
organ merged), compared with the two men in the scene: "ok", "fewer" (merged, missing or hidden by
the pose) or "extra". The picture panel shows it as a small note under each variant. It never chooses,
hides, reorders, regenerates or approves anything, and it does not measure direction or size.
Local benchmark on the 14 existing Seedream outputs: 10 of the 12 two-man explicit pictures read as a
single organ, which matched what was seen by eye (one penis bridging both men, the other missing).
Sogni research (free, read-only listing and quotes): no dedicated anatomy-repair model; candidates
for a later, separately approved paid repair pass are Dark Beast Krea 2 Identity Edit with the adult
LoRA "Mystic X v4" (author notes improved penetration scenes), about $0.09 per 1536×1024 picture, or
a Seedream edit of the chosen picture, about $0.04–0.05. Pony-family SDXL models are listed too, but
keep no reference identity.

## 2026-12-01: Anatomy repair trial, Krea 2 Identity Edit + Mystic X v4 (owner)

The owner chose the Krea + Mystic X pair for a paid repair test. Bounded trial (caps: 3 pictures,
$0.12 each, $0.40 total, one submission each, no retry, fallback or rewording): Sogni
`dark_beast_krea2_identity_edit_v1_2`, LoRA `krea2-mystic-x-v4` at 0.8, 10 steps, guidance 1,
1536×1024, the flagged Seedream picture as the only context image, and an English edit prompt
(keep both men, room, light and camera; fix only the genitals and the act: missionary anal sex,
the receiver's own penis separate on his belly, exactly two penises at their owners' groins).
Quote $0.059 a picture, $0.177 estimated in total. Sources: the 2026-11-30 22:23 variants 1 and 3
and the 19:40 picture. Local count before → after: 1 → 2 (ok), 1 → 2 (ok), 1 → 1 (unchanged).
Seen by eye: in the two fixed pictures the penises are separate and at the right men, faces stay
recognisable, but the kneeling man's body drifts (leaner, more muscular) and the point of entry is
still not clearly shown; the third picture is unchanged. The count's score floor was raised from
0.30 to 0.35 after a raised foot read as a penis at 0.31. Record, outputs and side-by-sides:
%LOCALAPPDATA%LivingUniverseision-trialsanatomy-repair-20261201 (outside OneDrive, not in the
catalogue). No in-app repair button, canon change or model switch yet; the owner decides after
seeing the pictures.

## 2026-12-01: Anatomy repair trial B, body reference and direct Krea (owner)

Owner: "Add meg Pákozdi testképét is", and asked whether Krea + Mystic X should be the base model,
or Seedream first and the repair after. Same model, LoRA and settings as trial A; caps 2 pictures,
$0.10 each, $0.20 total, one submission each. Quote $0.092 a picture (two context images), $0.184
estimated in total. (1) Repair of the 22:23 variant 1 with Pákozdi's approved single-person body
reference (a496684c) as the second image: the act is now correct by eye (the kneeling man's penis
enters at the point of entry, the receiver's own penis lies separate on his body), but Pákozdi's
body was not taken from the reference: he stays lean and muscular and his face looks younger. The
local count read 1, because it missed the receiver's penis (a miss, not a merge). (2) Direct
generation from the two men's body references without Seedream: two separate penises, but Pákozdi is
not recognisable and details leak from the references (the glass and the mud from Palor's reference
appear in the scene). Result: Seedream stays the base model for identity; a Krea + Mystic X repair
after it fixes the anatomy best, at the cost of body drift of the man being repaired. Found during
the trial: Pákozdi's first approved body reference (03641090, the one every Seedream order binds) is a
two-person picture without a crop; canon is unchanged and the owner decides about cropping it.
Record and pictures: %LOCALAPPDATA%LivingUniverseision-trialsanatomy-repair-20261201b.

## 2026-12-01: Anatomy repair trial C, LoRA 0.5 with single-person body references (owner)

Owner: try a weaker LoRA with Pákozdi's single-person body references. Same model and prompt as the
trial B repair; LoRA `krea2-mystic-x-v4` at 0.5; source the 22:23 variant 1; second image either
his mirror nude (a496684c) or his bathroom towel nude (bbab1357). Caps 2 pictures, $0.10 each,
$0.20 total; quote $0.092 a picture, $0.184 estimated in total (trials A–C together about $0.545).
Both results: correct act by eye (point of entry visible, the receiver's own penis separate) and the
local count reads 2 (ok) on both. The weaker LoRA did not reduce the anatomy fix. It did not stop the
body drift either: the kneeling man stays lean and muscular and younger-looking than Pákozdi's
references, so the drift comes from the edit model, not mainly from the LoRA strength. The towel
reference leaked its towel and water drops into the scene; the mirror reference leaked nothing.
Pákozdi's crop-marked two-person picture is the office one (34C867ED, role general); the bed picture
(035EF819-1, role body, the one Seedream binds first) still has no crop. Record and pictures:
%LOCALAPPDATA%LivingUniverseision-trialsanatomy-repair-20261201c.

## 2026-12-01: Genital-region-only repair, trial D (owner)

Owner: the bodies must stay as Seedream drew them; asked for a fix of the intimate parts only. Sogni
offers masked inpainting only as the SD 1.5 ControlNet "inpaint" (768 px, no reference identity), so
the region is handled locally: the NudeNet penis box sets a square crop (2.2× the box, at least
480 px, at most 60% of the shorter side), the crop alone (1024×1024) goes to Dark Beast Krea 2
Identity Edit + Mystic X v4 at 0.5, and the result is pasted back through a feathered circle
(radius 0.42 of the crop). A free dry run with a blurred stand-in changed 0 pixels outside the crop.
Paid trial ("Próbáld"): 3 pictures, caps $0.05 each and $0.15 total, quote $0.0394 each, $0.118
estimated in total. Result: in all three the act is now correct inside the circle (point of entry
visible, the receiver's own penis separate) and the local count reads 2; faces and bodies outside
the circle are the Seedream pixels. But the edit model recomposed each crop (pose of the thighs,
hands, sheets), so the feathered edge shows ghosted double hands and limbs. The edge mismatch is
measurable (mean absolute difference on the crop's outer ring 53–81, against about 3–5 when the
framing is kept), so a program can refuse such a paste on its own. Record and pictures:
%LOCALAPPDATA%LivingUniverseision-trialsanatomy-region-20261201d. No app change yet.

## 2026-12-01: Genital-region repair with Seedream as the editor, trial E (owner)

Owner: "Igen" to the same region method with Seedream 5.5 Uncensored as the editor. Same crops,
mask and prompt as trial D; the crop is Seedream's only context image (1024×1024). Caps $0.05 each,
$0.15 total; quote $0.042 each, $0.126 estimated in total (trials A–E together about $0.79).
Result: Seedream kept the framing (edge mismatch 0.9–1.1, so no ghosting at the circle's edge), but
it fixed less: in two pictures the kneeling man's penis now enters the receiver, the receiver's own
penis is still not drawn (local count 1 on all three), and the third picture is practically
unchanged. Trade-off so far: Krea gives the right anatomy but recomposes the crop; Seedream keeps the
crop but fixes the anatomy only partly. Record and pictures:
%LOCALAPPDATA%LivingUniverseision-trialsanatomy-region-20261201e. No app change yet.

## 2026-12-01: Best explicit snapshot setting, found and applied (owner)

Owner: "Kapsz akármennyi keretet, míg el nem fogy, kérlek találd ki és alkalmazd a legjobb beállítást
szexjelenetekre." Further paid trials (records in %LOCALAPPDATA%LivingUniverseision-trials):
- F1/F2 (3+3 pictures, $0.288): Seedream editing the original crop with the Krea-fixed crop as a
  second image keeps the layout (edge mismatch 2–5) and copies the right anatomy; Seedream alone with
  a stronger prompt fixed less.
- Live order ffd8107f (3 variants, $0.234, through the app's own picture API): the 2026-11-30 anatomy
  prompt plus a single-person body reference made Pákozdi recognisable and gave two separate penises,
  but no visible penetration.
- G (3 + 3 calls, $0.28): the full chain on that order gave the right act on all three (point of
  entry visible, the receiver's own penis separate), edge mismatch 2.7–3.9, faces and bodies untouched.
Trials A–G together, the live order included, about $1.59 (estimated quotes).

Applied:
1. Reference choice (`play-image-worker.mjs`): an uncropped approved reference that shows several
   people (two faces in the local face scan) is skipped for a cropped or one-face approved reference
   of the same role; the first one stays the fallback. Canon is unchanged; Pákozdi's bed picture is
   no longer sent as his body.
2. Local count (`anatomy-check.mjs`): two floors, 0.25 for ok/fewer and 0.35 for extra.
3. Repair chain (`anatomy-repair.mjs`, method `anatomy-region-chain-v1`): after a sexual-activity
   snapshot finishes, each variant in turn: local penis region → Dark Beast Krea 2 Identity Edit +
   Mystic X v4 0.5 on the 1024 px crop (anatomy guide) → Seedream 5.5 Uncensored on [original crop,
   guide] → feathered paste-back; a result whose edge mismatch is above 12 is not used. The prompts
   take the act from the snapshot's own Scene/Act lines; penetration wording only when the scene
   describes penetration. Each call takes its own quote (ceiling $0.10 a call; about $0.039 + $0.054
   a variant), is submitted once, and an uncertain outcome stops the rest of the order's queue; a
   repair cut off by a restart is marked interrupted. The repaired picture is imported as new media
   (provenance: method, models, LoRA, region, provider projects, source media) depicting both men;
   the original stays. The panel shows the repaired picture and places it when chosen. The order
   panel states the automatic repair and its price before the click, so the one labelled click stays
   the upload and cost acknowledgement (one-click picture orders, 2026-11-30).
No consent, censorship or canon rule changed.

In-app verification (same day, after a restart): opening order ffd8107f started the chain inside the
app for its three variants (quotes $0.0394 + $0.054 each, about $0.28). All three came back
'repaired': edge mismatch 2.9–3.5, local count 2 on each, imported as new media beside the
originals; the order was not placed. Seen by eye: the act is correct on all three; on the third a
small opening-like detail below the point of entry remains. Total spent on this work about $1.87.

## 2026-12-01: Anatomy repair v2, no second scrotum (owner)

Owner request: a test picture from the oral part and from the anal part of the Pákozdi talk
(conversation 28402328). The oral part was not pictured. There Pákozdi refuses on every line and never
agrees in his own words, so the snapshot consent gate blocks it, and nothing was worked around. The
anal part (the talk's current moment) went through the normal one-click path with one variant: order
be4df35b, Seedream $0.078, then the in-app repair (v1) $0.094. The result was 'repaired' with an edge
mismatch of 2.7 and a local count of 2. The owner saw a defect: under Palor's scrotum there was a
second scrotum where the anus should be. The v1 repair only made that second scrotum smaller.

Trial H (paid, $0.187, records in vision-trials/anatomy-chain-20261201h-*): the same chain, original
and region, with wording that says each man has exactly one penis and one scrotum, and that below the
receiving man's scrotum there is only his perineum and then his anus, where the other penis enters.
Two attempts: the edge mismatch was 3.4 and 3.6 and the local count 2 on each. By eye, on both, the
second scrotum is gone and the entry sits directly below Palor's own scrotum. One Krea guide was badly
wrong, and Seedream still gave a correct result from the text.

Applied as `anatomy-region-chain-v2` (app/anatomy-repair.mjs). The provenance model label now comes
from the method version. Same models, LoRA, strength, region, paste-back and limits. No consent,
censorship or canon rule changed. Total spent on this work is now about $2.24.

## 2026-12-01: Core statement, open to sex by default (owner)

The owner made this the most basic statement about the program: a private game for personal,
non-commercial use by its owner, an adult gay man. It is not politically correct or shy, it has no
discreet or adult-mode switch, and by default every character is open to sex. Even if he is hesitant
at first, he wants it and craves it, each for his own reasons. Applied:
- The top of PROJECT_VISION.md and of AGENTS.md now carry the statement.
- `WILLING_RULE` (app/play/rules.mjs), the base rule in every character's flirt, intimate and
  hostile prompt, now says every character is open to sex and craves it for his own reasons. Early
  hesitation is the prelude to his desire, and he soon says in his own words that he wants it.
  yielding.mjs stays its safety net.
- Adult content was already forced on in play settings, and no hidden or discreet picture view
  was built, so nothing needed removing there.
Unchanged: Palor's own stop is respected. The snapshot consent gate is unchanged: it still reads
the character's own words, and under this rule those words now turn to yes.

Addendum (owner, same day): anger, hurt, tension or a bad mood changes the tone and manner of the
sex, never the willingness. `WILLING_RULE` says so: the sex can be rougher, more heated, mocking,
possessive, vengeful or hungrier. Hostility already opens intimate scenes (hostile tone); the
bad-terms rule applies only with adult content off, which play no longer allows. The rule was then
shortened to keep the in-person prompt under its token cap, and the English copy in the
language pilot (ops/conversation-language.mjs) was updated with its new fingerprint.

## 2026-12-01: Sex scene pictures in the talk, at any line, auto-placed; no blur (owner)

The owner chose ideas 1, 2 and 4 from the sex scene picture proposals, and dropped discretion.
1. A placed talk snapshot is attached to the talk line it shows (`play_line_scene`, source
   picture_order; it replaces an automatically chosen scene picture on that line). The talk
   history shows the picture under its line, and a tap opens it full size.
2. Every line in the history of a face-to-face talk has a camera. It orders a snapshot of that
   moment: the scene prompt reads the talk up to that line and leaves out the running summary and
   the tracked body state, which describe the latest moment. Without a chosen line the snapshot
   shows the latest line, as before. The consent gate reads the same lines.
4. A one-variant explicit order whose anatomy repair came back 'repaired' places itself on the
   server, even with the panel closed. The panel still defaults to one variant, and other orders
   still wait for the owner's choice.
No discretion: intimate pictures are no longer blurred in the journal, phone pictures, the memory
album or the shared photos. Idea 5 (an album for each pair) already exists: placed snapshots go to
the character's shared scenes, and the relationship card and album show them.

## 2026-12-01: Sex-scene visual audit, 80 findings (owner)

The owner asked for a full search for bugs and visual problems, aimed at a superior sex-scene
experience, with at least 75 items. I checked the sandbox at desktop and phone sizes and scanned the
code. The full list with a status for each item is in docs/audits/2026-12-01-sex-scene-visuals.md:
45 fixed, 3 improved and the rest noted. The main changes:
- An open intimate scene holds the partner in that room (whereabouts reason "közös jelenet
  Palorral"), and it is never closed as stale. Before, a break or a schedule change walked him out
  of bed, and the next load closed the scene as "Félbehagyott beszélgetés".
- The map key and the "Térkép" breadcrumb ask before they end an intimate scene.
- *Narrated actions* show as italic action text everywhere in the talk (reply, Palor's bubble,
  suggestions, history, group and phone chips); raw asterisks are gone.
- Suggestions never have Palor penetrating when the recent lines show him receiving. The role guard
  runs on new suggestions and on stored ones when they are shown again.
- Lying poses lie low over the bed instead of floating at the top of the scene.
- Phones: the reply is read from its start and keeps its room, the header steps aside during sex,
  the scene picture sits at the top, the chips snap, and the panels fold into rows.
- Desktop: the chips wrap, and opened panels are solid cards. No "💔" badge shows during an intimate
  scene, the history opens at the newest line, and the relationship buttons fit their labels. The
  talk pill no longer covers the phone screen's send button.
- New texts: ten room views, two picture statuses and the leave-scene question. "✨ Jelenetkép" (view)
  is now distinct from "📸 Pillanatkép készítése" (new picture), and "Kör visszavonása" is shorter.
No consent, censorship or canon rule changed. My own mistake is recorded with the audit: opening
live play on a second app copy moved the clock 8h41m, ran a $0.23 world round and closed the live
Pákozdi scene.

Follow-up (owner: "Restart and continue"): the live Pákozdi bedroom scene (conversation 28402328), which my visit had closed as stale, was reopened. Its status was set back to open and the "Félbehagyott beszélgetés" summary was cleared; nothing else had been written by that close. With the new hold Pákozdi stays in the bedroom while the scene is open. The app was restarted. I checked it in the sandbox, not by opening live play.

## 2026-12-01: Sex scenes: front and centre, on his own bed in the room photo

Owner: "During sex scene it is a good thing if the subject of the sex scene is front and center but
still fit him into his surroundings. If needed change the sprite's view angle or the background."
The wider goal (same day): every figure fits the room it is in, and the men live in the world.

- A bed spot in a room stage (fitted to his in-room lying figure) can carry `act:{scale}`. During sex
  the act pose (`fekvo-egyuttlet`) is drawn in the room photo on that spot: the same centre and
  mattress line, at the given share of the spot's width (`bedActPlacement`, `bedScenePose`). The
  photo then zooms in on him (at most 1.8× the cover scale), so he is front and centre and above the
  reply. Pákozdi's bedroom has `act:{scale:.8}`, checked on the photo against his fitted bed figure.
- After the act, while the scene is still open, he stays naked on that spot (the spot's own
  `-nude-flaccid` figure) until his own narrated action shows him getting up or dressing. This does
  not depend on the clothing tracker, which recorded nothing in the Pákozdi scene.
- The oral pair figure is a close shot cut at the thighs, so it stays a close-up: anchored to the
  bottom edge (the cut sinks into the stage fade), with the photo aimed at the room's bed view.
- When his head is on the right of the bed, Palor's echo bubble moves left above the reply, so it
  no longer covers his face and chest.
- Rooms without a marked bed spot keep the earlier close-up. The automatic room scan, the generated
  in-room act pictures (new view angle or background, paid, per approved batch) and the light match
  are the next steps of the fit plan; none of them ran. No consent, censorship or canon rule changed.

## 2026-12-01: Comic-book look; trackers, act photos, repeated messages, Palor's figure

Owner: "I dont want it photo real, i want it basically as in a comic book. Not photo real but the
sprites shouldnt be out of place." Photorealism is not the goal; every figure fitting its room is.
A single filter over the photo and the figures was tried (preview only): it flattens faces until the
men are no longer recognisable, so it was not shipped. A comic look has to come from the pictures
themselves (comic-style generated figures and backgrounds), which is a paid step for a later
approved batch. Owner then asked to correct four audit items:

- **Trackers.** In the Pákozdi scene the clothing state had 35 turns and 0 accepted changes. The
  checker refused Palor undressing the other man without his name ("lehúzom a pólóját",
  "lehúzom a nadrágod") and "mindketten meztelenek"; "póló" with its accent did not count as a
  clothing word. In a one-to-one scene his/your garment and "both of us" now name the other man;
  "meztelenek" and "összes ruhám" count as naked. The narration itself is read for common undressing
  phrases (`narratedClothing`), checked like the model's entries; the model's entries win for the
  same person and slot. Replayed on the real scene: trousers opened, then off, shirt off, both naked.
  The body tracker maps near-miss words ("hanyatt", "felette", "dug") onto its lists, reads
  first-person narration as a fallback (`narratedBody`; requests and questions are not facts),
  records each turn's outcome in `memo.body_status` (the side call used to swallow every error),
  and the panel shows the scene description when nothing is tracked yet.
- **Scene photo.** A turn that names a sex act (oral, penetration, hand) now needs a photo of that
  act; sharing only "bed" is no longer enough. The act words include everyday Hungarian ones.
- **Phone messages.** Kevin sent nearly the same message four days in a row; Palor never answered.
  The world round now shows each man his last four messages to Palor, says when they went
  unanswered, holds back a message that repeats an earlier one (most words or the first four words
  the same), and after two unanswered messages he waits three days. Nothing is retried.
- **Palor's figure.** During sex on a calibrated bed Palor's own lying figure lies in front of his
  partner on the same mattress, both heads towards the pillows, and the camera frames both men.
  Real pair figures of the act (oral and anal, Palor giving and receiving, in the room's own view)
  still need generation: a paid batch with its own quote and approval.
No consent, censorship or canon rule changed.

## 2026-12-01: Pákozdi's bedroom act pictures (paid, owner-approved)

Owner: "Do generate it", then "Yes" to the quote (4 × $0.09 = $0.36; caps $0.15 each, $0.60 total;
one submission each, no retry). Seedream 5.5 Uncensored via Sogni, 1536×1024. Context images: the
bedroom photo (media 1ad87254, so the room and camera stay the same), then the approved face and
body references of Palor and Pákozdi used by picture order be4df35b (canon revisions unchanged;
Palor's body reference sent as its approved crop). Acts: anal and oral, Palor giving and receiving.
Record: %LOCALAPPDATA%\LivingUniverse\vision-trials\pakozdi-bed-plates-20261201\trial.json.
All four succeeded ($0.36). The room, camera and light were kept; no doubled genitals were seen.

Local face check (identity method, gate 0.65): "anal-palor-ad" Palor 0.68 (pass), Pákozdi 0.38;
"oralis-palor-ad" Pákozdi 0.35, Palor's face hidden by the act. In the two pictures where Palor lies
on his back ("anal-palor-kap", "oralis-palor-kap") his face does not match him (0.10). Only the two
good ones were installed, as Pákozdi's room figures `jelenet-anal-palor-ad` and
`jelenet-oralis-palor-ad` (new files in his figure folder, registered by the normal sprite scan).
A face fix for the other two (head-area edit with Palor's face reference, quote $0.066 each) waits
for the owner's decision.

In play: a bed spot lists its act pictures (`plates`, with where the two men are in each). During
sex the tracked act ("Palor → Pákozdi: behatol") picks the picture, else the newest lines do; the
picture is drawn full frame over the room photo and the camera covers the screen, aimed at the two
men (at most 1.8× zoom). Without a picture for the current act the cut-out on the bed stays, with
Palor's figure beside him. These are presentation assets, not canon or references.

Owner verdict (same day): "Oral, Palor sucking Pákozdi is okay, but Anal Palor on top is shitty".
`jelenet-anal-palor-ad` is out of the bed's act pictures; its installed copy was moved back into the
trial folder (removed-from-game-…png), so nothing is lost. Only `jelenet-oralis-palor-ad` is in play.

## 2026-12-01/02: Learning sex positions locally (DWPose), skeletons only

Owner: "Install or create an ai which can learn sex positions based on porn movies", then "Or from just
the other medias", "Install everything", and "in Letöltések mappa and Zene/10_CHARACTERS mappa you can
find a ton of training media". No model is trained: positions are learned as two-person stick figures.

- Installed (owner-approved, free, checked by size and SHA-256; `ops/pose-learning-install-plan.json`,
  `ops/install-pose-learning.mjs --ack-install`): DWPose `yolox_l.onnx` and `dw-ll_ucoco_384.onnx`
  (huggingface.co/yzd-v/DWPose, Apache-2.0) under vision-local/models/dwpose, and ffmpeg 9.1 essentials
  (gyan.dev) under %LOCALAPPDATA%\LivingUniverse\tools.
- `app/pose-library.mjs`: the local two-person pose reader (CPU, onnxruntime-node), the pair rule (two
  touching people with a readable torso), a translation-, scale- and mirror-free description (body
  axes, relative pelvis/head/knee positions, which way each faces), seeded k-means, and first-guess
  names that the owner's names replace.
- `ops/learn-positions.mjs`: sources are the catalogue's explicit stills (sex-marked pictures, pose
  tags, sex-marked video frames) and, with `--folders`, the named folders. Folder pictures and 12
  sampled frames per video pass the local NudeNet check first: kept only with exposed male genitals,
  anus or buttocks and none of the female labels (the library is men only). Keys are content hashes,
  so no file names are stored; frames are deleted right after reading. Resumable.
- Stored: only skeleton numbers in %LOCALAPPDATA%\LivingUniverse\pose-library (reads-v1.jsonl,
  positions-v1.json, a stick-figure sheet). No pixels, no uploads, no catalogue, tag or canon writes.
- Running detached at below-normal priority (about 50,000 stills, several hours); log in run.log.
  Next: the owner names the groups; then the named stick figures guide generated pictures and check
  them before they are shown.

## 2026-12-02: Learned positions guide sex picture orders

Owner: "It is actually a high priority. To have a usable sex positions ai is a high priority. Dont need
to restart", then "Just continue". The learning job keeps running (not restarted); it now runs at high
priority and was relaunched through Windows' process service so a closing session cannot end it.

- From the tracked act and postures (`wantedPosition`) the game names the wanted position from one
  fixed vocabulary (missionary, doggy, riding, standing from behind, oral standing/lying, 69,
  spooning); the owner's Hungarian group names and the first guesses map onto it (`positionKey`).
- The largest learned group of that position gives its most typical stick figure; its geometry tells
  the giver from the receiver (oral: the head at the other's pelvis; penetration: the receiver's torso
  points away from the giver's pelvis), and each figure is labelled with the right name (`guideFor`).
- `app/pose-guides.mjs` saves that drawing as dataDir/pose-guides/<sha256>.png. A sex snapshot order of
  the newest moment sends it as the last context image; the manifest records its fingerprint, index,
  position and labels, the provider prompt says which image it is and that it must not be drawn, and
  approval stops (GUIDE_CHANGED) if the file differs. No learned position fits: no guide, as before.
  An earlier line never gets a guide (the tracked state belongs to the newest moment).
- Fixed on the way: the grouping could not rebuild stored figures (scale), the random start could
  overflow, and the first guesses now tell all fours from lying by the lower man's knees.

The laptop restarted unexpectedly at 07:41 on 2026-12-02 (Kernel-Power 41, no crash code), five minutes into
the job running all 16 threads at High priority. It cannot be proven to be the cause, but the job now runs
at normal priority with 6 threads (`--threads 6`, a new optional cap in both local models), still resumable,
still 10_CHARACTERS first and then Letöltések.

## 2026-12-02 — Desktop Play picture orders for a named cast

Snapshot orders freeze the conversation, line and cast before the scene description is requested. Sogni assigns each depicted character an approved identity reference before using the remaining inputs for a body reference or pose. A pose guide for two applies only when the tracked action and roles match those two people. A group can include Palor and up to four named partners. Native ChatGPT orders can return a scene to the same conversation line. Whole photos and transparent shared figures have separate order histories. The opaque background and the paired anatomy repair do not apply to a transparent figure.

The regional repair uses `anatomy-region-chain-v3`. It compares the repaired region to its source before accepting it. It does not replace a group with a two-person correction. The configured whole-scene model remains unchanged. Tests covered reference allocation, returned files and scene placement with simulated providers. They establish no new benchmark for the quality of paid model outputs.

A cluster label alone is insufficient for a riding or standing guide. Visible hips, legs and contact geometry decide whether an individual example fits. `node ops/learn-positions.mjs --guide-examples` derives a small supplementary index from the already stored joint coordinates of exactly two people. The index is bound to the source library SHA-256. It changes no group names and reads no original images. On the existing local library the check recovered a standing example outside the six displayed representatives and withheld the mismatched riding guide.

## 2026-12-02: Pákozdi and Palor LoRA training sets; private GPU pilot plan

Owner: "train Pákozdi and Palor", "and yes" (pilot plan), "dont delete the server until after the deliberation".
This is the owner's authorization to train on these two men's pictures; nothing is uploaded or trained yet.
`ops/lora-dataset.mjs` built the sets locally (%LOCALAPPDATA%\LivingUniverse\lora-training): approved references
plus pictures where his face passes the owner-accepted gate (0.65, margin 0.10). Shared pictures are cropped to his own person and
skipped when another face is inside; pictures are made upright first; slanted shots (eye line over 35°), near-duplicates
and pictures without a face scan are left out (checked on contact sheets: unscanned pictures showed him with a creature).
Result: Pákozdi 40 (17 approved, 23 face-verified), Palor 22 (3 approved, 19 face-verified), each with a provenance
manifest. Plan: docs/PRIVATE_GPU_PILOT.md (RunPod datacenter pod with a network volume, $10 cap, stop not delete).

## 2026-12-03: Explicit Play scenes on the private GPU

Owner: "elkészült a szerveren a pákozdi és Palor Lora-ja. be tudnád kötni az explicit jelenetekhez a szerver
általi generálást?" The private GPU snapshot path (`app/gpu-snapshots.mjs`, clothed talks) now also takes
explicit talks (content `sexual_activity` or `nudity`) of two men who both have an identity adapter
(`lora-models/krea2-identity-v1`: Pákozdi `pakozdi_office_120` at 1.32, Palor `palor_palorfocus_300` at 1.0).
`app/gpu-explicit.mjs` builds the graph: Krea 2 RAW BF16 with the public SNOFS LoRA (strength 1, the
2026-12-03 trial B setting) draws the act at 1536 × 1024, then each of the two largest faces, left to right, is
redrawn with only that man's adapter (Impact Pack face detector and detailer, denoise 0.55). The prompt is built
from a finite vocabulary: the tracked act and postures, a place word and the light; no dialogue, scene
description, appearance notes or reference picture leaves the PC. Krea 2 has no pose control here, so the
position is in words only, and the left/right face assignment relies on the prompt being followed.
Before submitting, the server's ComfyUI node list and files are checked; a missing node or file refuses the
order without starting a picture. The estimate is a quarter hour of the running rate plus transfer (clothed:
ten minutes). One labelled click remains the cost acknowledgement; the Sogni anatomy repair does not run on
these pictures (it would be a separate paid upload).

Live test (owner: "Igen, egy próbakép"): one missionary picture, Palor giving, seed 1203; 4.2 minutes of server
time (about 0.12 USD), render 104 s, server stopped afterwards. All nodes and files were present. Position, nudity,
room and left/right order came out as asked; the penetration contact is unconvincing. The face pass at denoise
0.55 kept mostly the base faces: local match Pákozdi 0.39, Palor 0.19 (gate 0.65). A second picture (owner: "Pákozdi legyen az aki
aktív és behatol", 3.8 minutes, about 0.11 USD) at denoise 0.72 had the right roles and better contact, but
both faces came out smeared (no face found locally). Back to 0.55.

Comparison (owner: "Igen, 3 változat"; one start, 8.6 minutes, about 0.25 USD; the first start request had
been refused silently by the provider and cost nothing): same scene and seed, local face match Palor / Pákozdi.
1. Both adapters in the act at 0.6 of their strength, then the 0.55 face pass: 0.53 / 0.41, both penises
   detected, Pákozdi with his own fuller, hairy build. 2. Wider crop, two face rounds at 0.5: 0.18 / 0.20.
3. Codex's half-picture passes at 0.5: 0.21 / 0.40. Variant 1 is now the explicit graph. Both stay under the
0.65 gate: resemblance is better, not certified. Results in the same folder (cmp1–cmp3). Result: %LOCALAPPDATA%\LivingUniverse\gpu\results\explicit-20261203.

## 2026-12-03 — GPU pilot verdict, server access guide, gentler local position learning

Pilot pictures (both LoRAs, 22 pictures plus 4 fixed standing ones; results in
`%LOCALAPPDATA%\LivingUniverse\gpu\results\pilot-20261203`): owner verdict "these generated pictures are
really bad". Only the solos, both doggy pictures and one standing oral picture were usable. The hand-drawn
lying positions came out as cuddling, both men drifted to one face (local match mostly a weak "Pákozdi",
Palor almost never), and penises were often missing. Cause of the missing penis (owner: "on the standing
picture he hass no dick"): only 8 of Pákozdi's 40 and 2 of Palor's 22 training pictures were naked and the
captions never named clothes, so the adapters learned "dressed" as part of the man. The whole catalogue
holds only 8 (Pákozdi, of 87 face-matched) and 3 (Palor, of 27) pictures with a visible penis. Naming the
genitals in the prompt fixed the standing picture (penis found, face 0.62). `ops/gpu/check-results.mjs`
now also counts detected penises per picture (a flag to look at, not proof). Owner wants a realistic
explicit model, and to train with penis pictures; a model comparison and retrain were proposed (about
2.50 USD) and are not approved yet.

`docs/GPU_SERVER_ACCESS.md` (owner: "give me every details codex needs to reach the server"): how Codex on
this PC reaches the server. Paths and commands only, no secrets.

Position learning (owner chose "On the GPU server", then "stop" and "do it locally"): nothing was uploaded and
the server was not started. Windows logged four unexpected restarts on 1–2 Dec (Kernel-Power 41), the last
two during the folder run even at normal priority and 6 threads; it had not run since 2 Dec 08:49.
It now runs below normal priority with 2 threads, a 400 ms rest after every still (`--pause`) and
single-threaded ffmpeg, through `%LOCALAPPDATA%\LivingUniverse\pose-library\run-all.cmd`
(10_CHARACTERS, then Letöltések: about 31,300 pictures and 1,160 videos). Resumable; skeleton numbers only.

## 2026-12-07 — Optional offline 3D world map

The owner selected naturalistic scenery for the whole world, with the existing SVG retained. The original projection, shorelines and relief from 8b9c8b5 supply the geography. The terrain is illustrative. Play remains authoritative for presence, destinations and travel. Three.js 0.180.0 (MIT, official npm archive) is vendored locally, including its required core module. See app/public/vendor/three/README.md and LICENSE. No runtime CDN, external terrain service, sound or new character canon. Verification uses only the isolated Play sandbox.

The same camera and photographic inspection apply to all nine districts. Map inspection leaves Palor in place. The visible view samples presence, animates confirmed trips and changes lighting with the game clock. Rail geometry and landmark positions are schematic. Reduced motion, WebGL fallback and renderer disposal preserve the existing Play flow.

## 2026-12-07 — Photographic street approaches

The desktop route grid opens on demand. Street directions and marked room exits use existing Play targets. The daytime Káloz approach adds corner-lane.jpg, a text-only ImageGen illustration of an empty residential street. No private source image was uploaded. This intermediate view is presentation only. It preserves the catalogue exterior, residents, travel rules and canon.

## Photo-based local maps and street inspection (2026-12-07)

Use the saved district layout for bearings and location photography for close views. Keep inferred street neighbours separate from physical room exits. Local Three.js relief and image-specific depth are presentation data only. They do not change media, canon, occupancy or travel. See docs/PLAY_STREETS.md.

## Continuous photograph-based street geometry (2026-12-07)

The first walkable Káloz segment shares one Three.js scene across the junction, lane, gate and yard. Source pixels are mapped to separate geometry. Distances, occluded walls and adjacent scenery are illustrative. The walking camera and path tests are independent of the authoritative travel and presence network. Existing room imagery remains the destination at the threshold. No new dependency, generated media, paid request, upload or canon change. See docs/PLAY_STREETS.md.
