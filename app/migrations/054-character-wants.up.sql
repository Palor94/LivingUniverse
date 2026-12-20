-- Three-tier wants (2026-12-02, owner): the medium tier. A character's few-week goal and how it
-- goes, one row per step: set, advance, setback, done, dropped. The newest live "set" is his
-- current goal; progress and setbacks are counted from its live steps. Additive only; rewind
-- marks rows rewound_at (never deleted), like character_inner_states.
CREATE TABLE IF NOT EXISTS character_want_steps(
  id TEXT PRIMARY KEY,
  want_id TEXT NOT NULL,
  character_id TEXT NOT NULL REFERENCES characters(id),
  kind TEXT NOT NULL CHECK(kind IN ('set','advance','setback','done','dropped')),
  text TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  world_day TEXT NOT NULL,
  slot TEXT NOT NULL DEFAULT '',
  event_id TEXT,
  created_at TEXT NOT NULL,
  rewound_at TEXT);
CREATE INDEX IF NOT EXISTS character_want_steps_character ON character_want_steps(character_id,created_at);
CREATE INDEX IF NOT EXISTS character_want_steps_want ON character_want_steps(want_id);
