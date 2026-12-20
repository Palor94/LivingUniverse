CREATE TABLE IF NOT EXISTS play_occasional_visits (
  id TEXT PRIMARY KEY,
  character_id TEXT NOT NULL,
  location_id TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  reason TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS play_occasional_visit_window ON play_occasional_visits (starts_at, ends_at);

CREATE TABLE IF NOT EXISTS play_solo_actions (
  id TEXT PRIMARY KEY,
  location_id TEXT NOT NULL,
  activity_id TEXT NOT NULL,
  activity_label TEXT NOT NULL,
  minutes INTEGER NOT NULL,
  completed_minutes INTEGER NOT NULL,
  finished_at TEXT NOT NULL,
  encounter_character_id TEXT,
  passerby_until TEXT,
  random_town_id TEXT,
  roll_day TEXT NOT NULL,
  roll_slot TEXT NOT NULL,
  rewound_at TEXT
);
CREATE INDEX IF NOT EXISTS play_solo_active_passerby ON play_solo_actions (passerby_until) WHERE rewound_at IS NULL;
CREATE INDEX IF NOT EXISTS play_solo_roll ON play_solo_actions (random_town_id, roll_day, roll_slot) WHERE rewound_at IS NULL;
CREATE INDEX IF NOT EXISTS play_solo_encounter_history ON play_solo_actions (finished_at) WHERE rewound_at IS NULL AND encounter_character_id IS NOT NULL;
