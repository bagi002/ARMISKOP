async function ensureWeaponModernizationPresetSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_weapon_modernization_presets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      source_name TEXT NOT NULL,
      source_name_key TEXT NOT NULL,
      source_modernization_level INTEGER NOT NULL CHECK (source_modernization_level >= 0 AND source_modernization_level <= 2),
      modernized_name TEXT NOT NULL,
      modernized_name_key TEXT NOT NULL,
      usage_count INTEGER NOT NULL DEFAULT 1 CHECK (usage_count > 0),
      last_used_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      UNIQUE (simulation_id, source_name_key, source_modernization_level, modernized_name_key)
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_weapon_modernization_presets_lookup
    ON simulation_weapon_modernization_presets(simulation_id, source_name_key, source_modernization_level);
  `);
}

export { ensureWeaponModernizationPresetSchema };
