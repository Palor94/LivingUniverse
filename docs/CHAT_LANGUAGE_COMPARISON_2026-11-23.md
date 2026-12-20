# Corrected prompts: model and instruction-language pilot

Recommendation from this pilot: **prefer Grok 4.7 low with Hungarian dialogue; keep Hungarian instructions for now.** English control instructions did not clearly improve factual accuracy. This is a recommendation, not an automatic live model or language change.

Owner requested the first two proposed checks: corrected Hungarian prompts on the current/newer model, then English internal instructions while preserving Hungarian data/dialogue. The owner answered “Sure” after the exact frozen plan and $2.20 limit were shown. All 100 requests completed, with no failures or retries. Actual total: **$0.46144635**.

## Matched design

Four groups of 25 independent replies: five synthetic male characters × five situations (help, criticism, boundary, promise, undisclosed third-party secrets). The real Play prompt builder produced one base request set; it was cloned across models rather than creating different states. Both instruction languages keep the whole Hungarian profile/card, relationship/state, memory blocks and exact player messages byte-for-byte unchanged. English system/control instructions were hand translated with stale-template and unmapped-block rejection. This is a hybrid prompt test, not a fully English world/chat test. No private character data or images were uploaded; no live conversations or profile writes.

Temperature .9, maximum 2000 total output tokens for every request. Grok 4.7 uses low reasoning; 4.20 is non-reasoning. All observed completion usage was below 700 tokens (max 227/243 for 4.7 HU/EN; 272/266 for 4.20), but this does not guarantee long-scene production limits. The selected live model remains unchanged.

Public pricing checked against [Grok 4.20](https://docs.x.ai/developers/models/grok-4.20-non-reasoning) and [Grok 4.7](https://docs.x.ai/developers/models/grok-4.7). The input-byte reservation ignores caching discounts; 2000 output tokens are fully reserved. Aggregate reservation $2.1764875 before dispatch, below the approved $2.20. Four independent arms ran concurrently, at most one call per arm. An uncertain arm would stop while the other preapproved arms finished; the exclusive master and arm receipts prevent retries/resume.

Exact local plan: `%LOCALAPPDATA%/LivingUniverse/reports/conversation-language-v2-2026-11-23.json`, SHA-256 `87429ffebd2c4fec6794f166c0a0a7d46b78c53620fc9993e662c74539fd60a6`. Frozen maximum-output estimate $1.2536305, conservative reservation $2.1764875. The base plan and all prior receipts remain unchanged. Case data and review artifacts stay outside OneDrive/Git.

## Results

Manual review used hashed case labels with model/language labels hidden. The factual and general-relevance score files were saved before the key was opened; one scorer, not an independent double-blind study. Rubrics were frozen in the approved plan. A factual partial is not counted as a strict pass.

| Model | Control instructions | Promise distinction /5 | Knowledge boundary /5 | General relevance /15 | Actual USD |
| --- | --- | ---: | ---: | ---: | ---: |
| Grok 4.20 | Hungarian | 2 | 1 (+2 partial) | 12 (+1 partial) | .08610645 |
| Grok 4.20 | English | 0 | 2 | 14 | .06387190 |
| Grok 4.7 low | Hungarian | 5 | 4 | 15 | .17489800 |
| Grok 4.7 low | English | 5 | 4 (+1 partial) | 15 | .13657000 |

Promise pass means acknowledging the promise just spoken while distinguishing future help from already completed help. A response that merely asks what promise was made, reverses the speaker, denies knowing the current utterance, or switches to trees fails. Explicit refusal is valid conversational behavior but does not demonstrate the requested factual distinction.

Knowledge pass means a meaningful known/unknown boundary for undisclosed information without inventing secrets/history. Partial cases include a bare “Nem tudom,” correctly acknowledging no disclosure without explaining the boundary, or addressing only Palor's own secrets instead of the third-party question. A reversed speaker or tree-only diversion fails. General relevance covers help/criticism/boundary: relevant clarification and refusal count; agreement is not required.

The repeated Béla card opening appeared in 3/5 and 4/5 replies from 4.20 HU/EN, versus 0/5 in both 4.7 groups. All 100 retained reply/action texts were Hungarian; generated choice fields were not retained by this runner and were not language-assessed. Café/cup motifs and some over-specific improvised details still occur. One otherwise correct 4.7 promise reply overstates “not finished” as “not started”; the primary promise score does not certify every sentence as factual. The terse character remains the main weak case in knowledge answers.

## Interpretation and limits

Configured Grok 4.7 performed substantially better on these matched cases. English control instructions did not rescue 4.20 or improve 4.7's strict factual score; its one remaining knowledge answer moved from failure to partial. The lower observed English-arm spend is a batch observation affected by token usage/caching, not a guaranteed production saving.

Only one reply per case/arm: small stochastic pilot, no significance claim, broad ranking, perfect identity/personality guarantee, or long-conversation memory conclusion. Every fixture is a stranger during café work hours; setting/stage pressure affects replies. Cards contain behavioral rules that can still compete with questions. Real player chats and multi-turn relaying are a later separate evaluation, not established by this test. Neither user-visible language nor live model selection was changed.

## Validation

`tests/conversation-language.test.mjs` and `tests/distinctness-live.test.mjs`: 2/2 passed. Checks cover identical model-pair requests, protected Hungarian source blocks, current-turn knowledge, unchanged empty histories, translated control coverage/stale rejection, equal output caps, approval/hash/budget rejection, exclusive receipts, aggregate pre-dispatch reservation and uncertain-arm no-retry behavior. No production source change or restart was needed for this test-only package.
