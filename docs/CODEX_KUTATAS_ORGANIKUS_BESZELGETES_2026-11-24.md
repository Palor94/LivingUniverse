# Codex: kutatás – élőbb, organikusabb beszélgetések (2026-11-24)

Másold be Codexnek az alábbi feladatot. Csak kutatás: nem telepít, nem ír kódot a projektbe,
és nem küld projektadatot külső szolgáltatásnak. Az eredmény egy jelentés, a döntés a tulajdonosé.

```text
TASK: Research open-source projects on GitHub that make long role-play conversations with LLM
characters feel alive and organic, and report which concrete mechanisms we should adopt.
Research only: do not change project code, do not install packages, do not run paid API calls.

PROJECT (read these first, in this repo):
- AGENTS.md, DECISIONS.md (newest entries at the end, 2026-11-24), docs/VISION_ENGINE.md not needed.
- Living Universe is a local Node app (node:sqlite, no framework). Play mode runs one-to-one and
  group conversations in Hungarian between the player's character Palor and fictional adult male
  characters; scenes may be sexual between consenting adults. One xAI Grok call per turn returns JSON
  (reply, beat, spark, choices, scene line, optional memo/guest lines).
- Conversation code: app/play-mode.mjs (talkOnce builds the prompt), app/play/rules.mjs (closeness,
  NARRATION_RULE, MOVE_ON_RULE), app/reply-check.mjs (opener guard, talk-wide tics, replyIssues
  guard with one rewrite), app/play/suggestions.mjs (Palor's suggested lines: slots, filter, a
  Palor-side call), app/stance.mjs, app/agenda.mjs, app/appraisal.mjs, app/inner-state.mjs,
  app/social-experiences.mjs, app/talk-history.mjs, app/conversation-focus.mjs.
- Already studied and partly adopted – do NOT re-report these unless you find a specific mechanism
  we have not used: a16z-infra/ai-town (MIT), joonspk-research/generative_agents (Apache-2.0), Covel.

THE PROBLEM (real session 2026-11-27, summarised; do not ask for the transcript):
A long in-person scene with one partner plus a guest started well, then went flat: the partner
repeated one demand about ten times, rotated the same stage-direction formula in nearly every reply,
treated the player's narration of events as orders and undid it, refused proposed changes of
position/role, and the guest only echoed the partner and repeated his own line verbatim. Suggested
player lines were polite questions handing the decision back. We patched this with prompt rules, a
deterministic repetition guard and better suggestions. Now we want the scene to feel ALIVE, not only
"not broken": initiative, surprise, escalation and de-escalation, consequences, varied rhythm.

PRIMARY RESEARCH PRIORITY (owner clarification, 2026-11-24):
The system already reads personality, goals, memories and emotional state, yet the owner reports
that conversations become repetitive after roughly ten minutes: a character keeps pursuing the
same demand and gets stuck in one role. This is the central failure to explain and address.
More personality fields, longer prompts or synonyms for repeated lines are not sufficient evidence
of a solution. Distinguish a stable personality from a temporary stance, role or conversational tactic.

Prioritize concrete mechanisms for:
- Intent lifecycle: remember that a request was made, answered, declined, fulfilled or superseded;
  stop resurfacing it without new evidence, while preserving genuine boundaries and consequences.
- Adaptive tactics: keep a recognizable character who can change approach, yield, reconsider, pause
  or pursue another context-appropriate intention after the player acts. Do not equate agency with
  stubborn opposition, and do not force agreement or random personality changes.
- Semantic repetition: detect the same demand, veto, reaction or interaction pattern even when its
  wording changes. A different sentence is not necessarily a different contribution.
- State feedback: investigate whether repeatedly injected goals, mood, relationship interpretations
  or summaries reinforce one role. Treat this as a hypothesis to test, not an established cause;
  consider model limitations, context truncation and conflicting instructions as alternatives.
- Event-driven revision: let accepted current-scene events update the next available actions and
  provisional interpretations, instead of restoring the earlier position or emotional framing.
- Sustained quality: evaluate the beginning, middle and late parts of long conversations, including
  ordinary quiet talks and group scenes, not just openers or a few isolated responses.

Success means a conversation can remain coherent, character-specific and responsive beyond
20 minutes of normal use, with meaningful changes when appropriate. This is an evaluation target,
not a guarantee or a deadline for injecting a twist. Record turn count and context length as well as
elapsed time; reading speed and response latency must not determine when a character changes.
A quiet shared moment may be successful. Novelty must not mean constant escalation, forced scene
endings, manufactured conflict, invented secrets or new characters.

WHAT TO LOOK FOR (mechanisms, not whole apps):
1. Anti-repetition and novelty in long role-play beyond prompts: n-gram/phrase bans, DRY/XTC-style
   ideas that work WITHOUT sampler access (we only have a hosted API), novelty scoring, candidate
   reranking, cheap self-critique. Check which knobs the xAI/OpenAI-compatible APIs actually expose
   (presence/frequency penalty, logit bias, n>1) – cite the docs.
2. Scene/plot state and pacing: drama managers, beat/tension tracking, "director" or narrator agents
   that inject events, escalation curves, when to end or turn a scene.
3. Character initiative: desire/goal-driven turns, characters who start things, react to the room,
   change their mind; agency without overriding the player's narration.
4. Player authority: how RP frontends treat the user's narration/stage directions as canon
   (impersonation, author's note, world info, "OOC" handling) and how they avoid the model
   re-litigating it.
5. Multi-character scenes: turn-taking, giving each extra character his own drive and voice,
   avoiding echo characters.
6. Reply options / suggested player lines: how visual-novel or interactive-fiction projects generate
   good choices (distinct intents, brevity, voice matching the player).
7. Memory without stance-lock: keeping episodic facts separate from interpretations, so a bad
   scene does not turn into a lasting grudge by accident; reflection with decay or revision.
8. Cheap automatic evaluation of liveliness: distinct-n, self-repetition, initiative ratio, question
   ratio, "who drives the scene" metrics usable offline on our stored transcripts.

Good places to start (verify each; drop anything stale or irrelevant): SillyTavern and its
extensions, KoboldAI/KoboldCpp docs, Agnai, RisuAI, text-generation-webui extensions, Letta (MemGPT),
CAMEL, ChatDev-style multi-agent turn-taking, Inform/IF and drama-manager research code (Façade-like),
"LLM interactive fiction" and "story director" repos, Hugging Face/academic code for persona
consistency and repetition metrics. Search GitHub for more; prefer projects with recent activity.

RULES:
- Read on GitHub, or shallow-clone into a temporary folder OUTSIDE this OneDrive project and delete it
  afterwards. Never install anything into this repo; never run unknown code.
- Never paste project files, character data, transcripts or names into any external service.
- Licence for every item. MIT/Apache-2.0/BSD: code ideas may be adapted with attribution.
  GPL/AGPL/unknown: describe the IDEA only, no code copying.
- Our constraints: Hungarian output; one main model call per turn (an extra call must be justified
  and cheap); deterministic code preferred; owner rules in AGENTS.md (male characters only, adults,
  consent and closeness stages, no new characters from automation, admin data never in prompts).

OUTPUT: write docs/RESEARCH_ORGANIC_CONVERSATION_2026-11-24.md (Hungarian or English) with:
1. A ranked shortlist, at most 10 items. For each: repo URL, licence, last activity, the exact
   mechanism (file/function), evidence it helps, which of OUR files it would touch, effort S/M/L,
   extra model calls/cost, and risks.
2. A top 3 with a concrete integration sketch against our code (what changes in talkOnce, rules,
   reply-check or suggestions), each with how we would measure the improvement offline.
3. A short "looked at, rejected" list with one-line reasons.
4. The API knobs found in point 1 (supported or not by xAI Grok), with doc links.
5. For the top 3, explicitly explain how each breaks repeated intent/role lock after a long exchange,
   beyond lexical variety. Identify what is already present locally and the exact missing mechanism.
   Separate source-backed behavior, our adaptation and untested hypotheses. Include limitations if
   the mechanism can merely rephrase a loop, hide it or move it into memory.
6. A long-conversation evaluation design: repeated-intent run length, ability to revise tactics after
   player input, obsolete goals reintroduced, current-scene reversals, guest echoing, and maintenance
   of character voice. Report early/middle/late windows at comparable turn/context budgets. Pair
   local automatic diagnostics with human labels; do not claim offline replay proves the quality of
   replies never generated. No new paid evaluation is authorized by this research task.
Do not implement anything. Stop after the report.
```
