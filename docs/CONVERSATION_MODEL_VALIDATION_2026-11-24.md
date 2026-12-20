# Conversation quality and model validation

24 November 2026. Living Universe. Synthetic adult male characters only.

The local implementation is tested and activated. The first paid trial reproduced the user's complaint: recognizable voices became repetitive roles. Passing application tests did not establish enjoyable dialogue. Grok 4.20 remained repetitive after concrete prompt defects were removed; the same corrected scene was also tried with Grok 4.7.

## Implemented changes

- Conversation-local requests retain stable IDs, speaker-attributed quotations and open/offered/addressed/closed states. An answered request cannot be reopened by a model update. A prompt cue is separate from an action.
- A bounded attempt/outcome ledger records actual quoted attempts, deferrals, failures and narrowly recognizable completed tasks. One terminal result per attempt prevents artificial repeated rewards. Relevant evidence is required; unrelated completion, clipped negation and future promises are rejected. Failed approaches influence tactic choice without rewriting canonical personality. Social success outside the narrow completion recognizer may remain unclassified.
- The existing single rewrite allowance also reviews potentially paraphrased repeated requests. Invalid metadata cannot bypass it; a repeated verdict must cite a supplied request span and replace that span. The model still judges semantic equivalence. Failed, capped or uncertain review retains the first usable response; no third call occurs.
- Authored story briefs can stop prompting when an existing exit is satisfied inside the scene. Current speaker/exit/evidence checks, player-decision authority, undo and permanent owner approval gates remain in place. Stale moved or archived stages are excluded.
- Revised beliefs do not inherit support for the opposite proposition. Explicit relationship repair can resolve one linked grievance after the affected character's own release; an apology alone does not manufacture forgiveness or attraction.
- Psychological traits need matching observations from two conversations, even if a summary labels an inference as a fact. Owner values remain protected. Exact corroboration is conservative and does not prove independent behaviour.

Yarn Spinner's MIT saliency selector was adapted into JavaScript with its licence and pinned provenance retained. No new package or model was installed. State uses existing memo storage and existing rewind mechanisms.

## Defects found by the paid trial

The main system JSON example omitted the new state arrays; lower-priority instructions asked for them. Grok frequently omitted them, so lifecycle tracking could remain inactive. Both one-to-one and group system formats now include mandatory flow/attempts/thread_progress arrays. Their existence is not proof that a proposed interpretation is correct.

An unrelated pacing rule repeatedly suggested ending ordinary conversation after 14 transcript rows, roughly seven exchanges and sooner with guests. That rule was removed. Time-of-day defaults also invented hurry or busyness; now actual activities, commitments and character decisions establish those constraints. A character can still choose to leave.

## Paid runs

| Run | Accepted turns | Main + review calls | Confirmed estimated charge | Result |
| --- | ---: | ---: | ---: | --- |
| Initial implementation, Grok 4.20 | 58 | 58 + 5 | $0.432221 | complete |
| Corrected prompts, Grok 4.20 | 25 | 25 + 4 | $0.184901 | complete |
| Corrected prompts, Grok 4.7 | 25 | 25 + 2 | $0.369996 | complete |

Combined charge including any unresolved reservation: **$0.987118**, within the disclosed **$2 total ceiling**. Charges are calculated from returned token usage and verified published rates, not an invoice. Each request had an exclusive durable receipt and a conservative reservation before dispatch. No failed or uncertain call was retried. The two follow-up run ceilings were $0.60 and $0.90, so even their full reservations plus the completed initial run could not exceed $2.

Observed timing:

- Initial implementation, Grok 4.20: median complete main response 2.79 seconds.
- Corrected prompts, Grok 4.20: median complete main response 2.57 seconds.
- Corrected prompts, Grok 4.7: median complete main response 20.74 seconds.

These are complete-response timings from the isolated HTTP trials, not a measurement of production streaming time to first text.

The first run used two 25-turn conversations and an eight-turn group. The follow-ups used the same 25-turn blunt-character script, profiles and app routes, with corrected prompts. Grok 4.20 and 4.7 used their existing application provider settings, including 4.7's low reasoning setting and the app's output limits. This is one sample per condition, with sampling variation; it is not a statistically reliable model ranking. Only everyday scenes were tested, so adult-content compatibility was not established.

Qualitative review was performed by the assistant, without blind model labels or independent human scoring. The synthetic location had an outdoor label and a home-role link: kitchen drift may reflect that fixture ambiguity as well as model behaviour. Both corrected model runs shared the fixture. These results are consistent with the earlier project pilot in docs/CHAT_LANGUAGE_COMPARISON_2026-11-23.md, which preferred 4.7 on short matched replies; that earlier pilot is separate from this turn's cost and still did not prove long-conversation quality.

Protocol observations:

- Initial implementation, Grok 4.20: flow present 13/63 responses; nonempty 1; nonempty attempt reports 0; nonempty scene-progress reports 0.
- Corrected prompts, Grok 4.20: flow present 29/29 responses; nonempty 7; nonempty attempt reports 0; nonempty scene-progress reports 0.
- Corrected prompts, Grok 4.7: flow present 27/27 responses; nonempty 2; nonempty attempt reports 2; nonempty scene-progress reports 1.

The trial does not establish durable personality learning, relationship repair or reliable general outcome classification. Those paths have local software tests; missing or empty outcome annotations can still leave the adaptive feedback path unused.

## Qualitative findings

The first 4.20 run kept distinct voices, but the blunt character repeatedly returned to work/tools or dismissing conversation. The warm character circled around silence, leaves, presence and needing time. The group made some independent choices but had little actual character-to-character development. Scene summaries sometimes invented player movement, confused cup ownership or shifted morning to afternoon.

In the corrected 4.20 follow-up, all responses included state arrays, yet dialogue still returned to sharpening tools and morning solitude. The model also labelled an unrelated tool remark as an addressed garden-help intention. This demonstrates the remaining limit of exact-quote validation: it verifies that the words exist, not that the semantic label is true.

Grok 4.7 completed the same 25-turn script with a blunt but more varied character. It answered the difficult admission/apology questions (4–6), developed a film disagreement (10–13), respected the no-touch instruction (16), and accepted tea as separate from gardening (20–24). It correctly distinguished permission to sit closer from an actual player movement (15). At 23 it referred to the player's actual earlier statement. The final quiet response at 25 followed a varied conversation rather than replacing most of it.

The stored state recorded a quoted garden-help attempt and the player's refusal as one linked failed outcome. The request closed at turn 2, while the authored question exit was locally satisfied at turn 1. This is evidence that the metadata path worked in this scenario; it does not prove general autonomous learning.

It still invented an unrecorded past flowerbed accident at 4, and spatial wording/gestures sometimes repeated. Richer prose is not the same as fully grounded biography. The result supports using 4.7 in this application, with a large latency tradeoff, not a claim of flawless role-play.

## Validation and activation

The final Windows suite passed **730/730 tests**, without skips. Coverage includes real HTTP routes with synthetic providers, long conversations, guests/groups, undo/restart, exact evidence isolation, semantic rewrite safeguards, truncation and uncertain/capped review, stage satisfaction and personality feedback. The 30-situation acceptance matrix's maximum estimated input was 4,591 tokens against its documented 4,608 fixture ceiling; this is not a universal runtime cap.

Used the built-in guarded restart after no busy work and zero running/stuck jobs. New process 9768 started at 19:02:24 Budapest time; source check reported zero unloaded changes, and home and Play module returned HTTP 200. Existing tunnel/error/cost/outage warnings are separate from this verification. After the completed comparison, changed only the production conversation model to Grok 4.7 via the existing settings route and verified the provider read-back. The world engine remains disabled, the background world model remains grok-4-1-fast-non-reasoning, Hungarian dialogue is retained and the existing daily cap remains $2. No live character profile or memory was edited. The prior model setting is retained in the local work snapshot; the model selector can revert to grok-4.20-non-reasoning without undoing the code fixes.

## Follow-up on dialogue rhythm and group turn-taking

In the recorded Grok 4.7 garden scene, 24 of Marcell’s 25 replies included stage directions. In the initial Grok 4.20 archive scene, 18 of Olivér’s 25 replies contained Palor’s name. In the group trial, handing the floor to the two men produced a single remark about listening.

Play now allows a short spoken answer to stand alone. After three consecutive replies from the same character with a stage direction or direct address to Palor, the next prompt encourages a change of rhythm. The cue uses active dialogue history, including speaker identity in group and guest scenes. It expires when that pattern breaks. Group guidance gives an ongoing exchange between characters priority over the usual speaking rotation when Palor listens. Direct questions and player boundaries retain priority.

Replaying the two stored solo transcripts through the cue detector first flagged Marcell’s gestures before turn 5 and Olivér’s repeated address before turn 9. Synthetic HTTP tests verified that a short reply was saved as spoken and a group exchange retained both speakers and their order in one call. The Windows suite passed 741 tests.

The subsequent owner-approved Grok 4.7 trial generated eight solo and six group turns through Play in an isolated synthetic catalogue. All 14 calls settled on the first response. The usage-based cost was $0.176972 against a $0.75 ceiling.

For the same first eight player messages as the earlier Grok 4.7 solo run, Marcell used a marked stage direction in one reply, down from seven. His spoken replies ranged from 7 to 29 words, so this sample did not demonstrate a one- or two-word reply. His acceptance of the refused garden task sounded conversational. He also invented owning his shears for fifteen years and an incident pruning a tree the previous year.

On group turn 2, Olivér challenged Marcell directly. When Palor sat down to listen on turn 3, Marcell answered Olivér’s question. Olivér’s response about enjoying surprises then became Marcell’s opening on turn 4. Both characters also spoke on the final handoff. The exchange developed without further content from Palor, although the dialogue leaned on gardening metaphors and included awkward Hungarian such as “A végig tudom várni.” This group scene used a new script, and the earlier group run used Grok 4.20. Only the solo inputs support a same-model, same-script comparison. These are single samples per scene, reviewed by the assistant.

## Model decision

Decision: use Grok 4.7 for conversations, based on the earlier matched short-reply pilot and this completed long-scene comparison. It had roughly twice the observed per-turn cost and about eight times the median complete-response latency of corrected 4.20 in this sample. Repetition is a valid reason to benchmark other models. Content restrictions and role-play quality should be evaluated separately: a permissive model still needs to handle character range, the current question, narrative state, evidence and Hungarian. The present trials do not justify assuming that every uncensored model would be better.

If a less restricted open-weight candidate is tested next, [Nous Research Hermes 4 70B](https://huggingface.co/NousResearch/Hermes-4-70B) is a research candidate: its authors describe reduced refusals, role-play and structured-output training. Those are vendor claims, not validation in Living Universe. No alternative service account, deployment or model download was initiated.

Published rate reference: [xAI pricing](https://docs.x.ai/developers/pricing). Broader open-source research remains in RESEARCH_ORGANIC_CONVERSATION_2026-11-24.md.
