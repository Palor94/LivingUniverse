# Clothing continuity — 2026-11-24

Play keeps observed clothing state for each participant in an in-person conversation.
The expandable **Ruházat a jelenetben** panel shows garments, their current state,
and a removed garment's location when the conversation explicitly establishes it.
One-to-one conversations, groups and temporary guests use their own stable actor IDs.
Phone conversations do not track clothing.

## State and evidence

`app/clothing-continuity.mjs` stores schema-versioned state in the existing
`play_conversations.memo_json.clothing` field. Garment IDs survive removal and
putting on again. States are worn, open, displaced, damaged and removed. Explicit
upper-body, lower-body and whole-body coverage is tracked separately. Removing one
layer never proves that no other layer exists. Unknown details stay unknown.

Only exact evidence in the current accepted player narration, character reply or
guest reply can support a change. Quoted speech, requests, negation, future plans
and hypothetical actions abstain. A removed item cannot silently become worn again.
Speaker/actor checks prevent one person's metadata from changing another person's
clothes without matching narrated evidence. This is conservative text validation,
not a complete Hungarian or English semantic parser.

The prompt carries the recorded state into subsequent turns. Reusing a known removed
garment can trigger the existing shared reply-rewrite guard; there is no separate
clothing-analysis model call. Active clothing context allows 240 additional output
tokens. The compact cold rule keeps the existing 30-situation baseline within its
4,608-token guard (maximum estimate 4,601).

## Persistence and presentation

State is committed with the accepted conversation reply. It survives summary windows,
restart and export/restore. Existing one-to-one undo restores the earlier memo, including
clothing. This does not add group undo. A new conversation starts with unknown clothes;
this is not a global wardrobe, profile update, reference approval or canon revision.
Clothing state never supplies consent.

Known coverage influences existing dressed/shirtless/intimate portrait selection.
The system does not render each recorded garment into the sprites. The panel is read-only;
new narrated actions establish changes. Model metadata may be omitted or wrong, and the
evidence guard may abstain, so perfect continuity is not guaranteed.

## Verification and activation

- 756/756 Windows tests passed, including synthetic HTTP tests for long conversations,
  restart, export/restore, one-to-one undo, groups, guests and phone exclusion.
- The panel expanded correctly in a browser using synthetic data and the actual UI helper.
- Guarded restart activated the implementation; the doctor reported no unloaded code,
  no running/stuck jobs, and both Play and the new static module returned HTTP 200.
- No paid live-model quality trial was run, no model was installed, and no private
  media was uploaded for this change.

## Research provenance

The idea was informed by [WardrobeTracker](https://gitgud.io/deviantotter/sillytavern-wardrobetracker)
at revision `f3f6975f34ff73394e301bca16df0bb7f57a36e0`. This implementation was written
independently; no GPL implementation or assets were copied.

Separate adult-mechanics references were inspected through GitGud's public API:

- [Carnalitas Arousal Framework](https://gitgud.io/Lyskorie/carnalitas-arousal-framework),
  revision `89086330e8878876afaf6582936deef8546ceb2b`: `common/script_values/caf_arousal_basic_values.txt`
  defines gain/loss multipliers and arousal levels; `common/on_action/caf_arousal_gain.txt`
  uses scheduled updates with an adult guard.
- [MoreLovinLibraryReworked](https://gitgud.io/somepoi/morelovinlibrary-reworked),
  revision `ed3239557118239b5390158138568a9d0e7dbf41`: `Domain/Models/SexStatsSnapshot.cs`
  records encounter totals, partner history and role-specific counters;
  `Domain/Models/InteractionPhase.cs` supplies start/finish phases for presentation.

These are game-specific design references, not installed Living Universe dependencies.
No characters, media, rules or adult-mechanics implementations were imported.
