# Shared occasions — 2026-11-25

The owner requested useful ideas or implementation from MoreLovinLibraryReworked.
The independently written adaptation is a partner-specific shared-scene history in
Play → Relationships → a person's details → **Közös alkalmak**.

It shows all completed recorded scenes, broken down into personal meetings, telephone
conversations, groups, and intimate-marked one-to-one scenes. First/latest shared and
first/latest intimate-marked scenes link to their source transcripts. The recent
conversation list now includes actual group participation, and intimacy flags survive
a later switch back to ordinary conversation mode. Lifetime totals and first dates
are independent of the recent list's 20-item display limit.

## Evidence and boundaries

`app/shared-encounters.mjs` reads existing conversations and their intimacy flags.
It writes nothing, introduces no migration, makes no model call, and changes no
profile, canon, relationship level, consent or prompt. Closed, non-rewound scenes
are the source of truth. A mentioned person is excluded; group participation requires
exact stable-ID membership. Duplicate group IDs do not multiply counts. Groups are
not attributed as pair intimacy. Telephone conversations never count as intimate.

The existing intimacy marker includes undressing, so the panel explicitly does not
call it a sexual-act count. First recorded means first in these records, not a
biographical first experience. No sexual role, preference, virginity or relationship
status is inferred. World events and promoted copies are not added to the totals:
these are counts of recorded Play scenes, not a complete account of a character's life.

Previously retired records are still excluded. Existing export/restore
and backups already contain its source rows; there is no derived ledger to drift or
be double-counted. This panel is added to the existing relationship detail response;
the separate participant card API retains its existing field boundary.

## Source review

Reviewed the public source at pinned revision
`ed3239557118239b5390158138568a9d0e7dbf41`:

- [SexStatsSnapshot.cs](https://gitgud.io/somepoi/morelovinlibrary-reworked/-/blob/ed3239557118239b5390158138568a9d0e7dbf41/Domain/Models/SexStatsSnapshot.cs)
  supplies the design idea of per-partner history and first-record dates. Its broader
  game-specific counters and presets were not imported.
- [InteractionPhase.cs](https://gitgud.io/somepoi/morelovinlibrary-reworked/-/blob/ed3239557118239b5390158138568a9d0e7dbf41/Domain/Models/InteractionPhase.cs)
  distinguishes start/finish presentation. Living Universe already has conversation
  beats and portrait selection, so no redundant phase system was added.

The source project is GPL-3.0+. No implementation code, dependencies, media or
characters were copied or installed. This is an independently written design adaptation.

## Validation

Synthetic SQLite tests cover more than 20 records, first/latest dates, exact group
membership, mentions, duplicate members, invalid legacy JSON, open and rewound scenes,
mode/summary/flag evidence, telephone exclusion and restoring a rewound record.
HTTP regression verifies the relationship response and keeps the participant card
free of creator-only fields. Static browser checks cover translations and module loading.
No paid model run or private upload is part of this change.

Full Windows suite: 757/757 passed. Guarded restart activated the update; the running
app reported zero unloaded files and zero running/stuck jobs. A live read-only
relationship request returned the new totals and source IDs, and Play served the panel.
