-- Story threads (NEXT_GEN 3.4, owner decisions D-T1–D-T6, 2026-11-24). A thread is a few written
-- stages (storylets: condition + brief + written exits). Its progress is an append-only step log;
-- the current stage is always computed from the latest live applied step, so rewind only marks
-- steps and never rewrites the thread. Additive only.
CREATE TABLE IF NOT EXISTS story_threads(
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  premise TEXT NOT NULL DEFAULT '',
  character_ids_json TEXT NOT NULL CHECK(json_valid(character_ids_json)),
  status TEXT NOT NULL CHECK(status IN ('draft','proposed','active','archived')),
  private INTEGER NOT NULL DEFAULT 0,
  source_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(source_json)),
  activated_day TEXT,
  actor TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS story_thread_stages(
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES story_threads(id),
  ord INTEGER NOT NULL,
  title TEXT NOT NULL,
  brief TEXT NOT NULL,
  character_id TEXT NOT NULL,
  condition_json TEXT CHECK(condition_json IS NULL OR json_valid(condition_json)),
  serious INTEGER NOT NULL DEFAULT 0,
  exits_json TEXT NOT NULL CHECK(json_valid(exits_json)),
  UNIQUE(thread_id,ord)
);
CREATE TABLE IF NOT EXISTS story_thread_steps(
  id TEXT PRIMARY KEY,
  thread_id TEXT NOT NULL REFERENCES story_threads(id),
  from_stage_id TEXT,
  to_stage_id TEXT,
  ending TEXT,
  exit_id TEXT,
  cause TEXT NOT NULL CHECK(cause IN ('play','world','owner')),
  source_id TEXT,
  status TEXT NOT NULL CHECK(status IN ('applied','proposed','refused')),
  world_day TEXT NOT NULL,
  slot TEXT,
  actor TEXT NOT NULL,
  created_at TEXT NOT NULL,
  decided_at TEXT,
  rewound_at TEXT
);
CREATE INDEX IF NOT EXISTS story_thread_steps_thread ON story_thread_steps(thread_id,status,rewound_at);
