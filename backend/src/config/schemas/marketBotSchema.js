import { marketBotFamiliesByCategory } from '../../models/marketBotCatalog/index.js';

async function ensureMarketBotSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_market_bot_settings (
      simulation_id INTEGER PRIMARY KEY,
      is_enabled INTEGER NOT NULL DEFAULT 0 CHECK (is_enabled IN (0, 1)),
      generation_sequence INTEGER NOT NULL DEFAULT 0 CHECK (generation_sequence >= 0),
      last_run_year INTEGER,
      last_run_month INTEGER,
      last_release_year INTEGER,
      last_release_month INTEGER,
      last_added_count INTEGER NOT NULL DEFAULT 0 CHECK (last_added_count >= 0),
      last_withdrawn_count INTEGER NOT NULL DEFAULT 0 CHECK (last_withdrawn_count >= 0),
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);

  const settingColumns = await all('PRAGMA table_info(simulation_market_bot_settings);');
  const hasLastReleaseYear = settingColumns.some((column) => column.name === 'last_release_year');
  const hasLastReleaseMonth = settingColumns.some((column) => column.name === 'last_release_month');

  if (!hasLastReleaseYear) {
    await run(`
      ALTER TABLE simulation_market_bot_settings
      ADD COLUMN last_release_year INTEGER;
    `);
  }

  if (!hasLastReleaseMonth) {
    await run(`
      ALTER TABLE simulation_market_bot_settings
      ADD COLUMN last_release_month INTEGER;
    `);
  }

  await run(`
    INSERT OR IGNORE INTO simulation_market_bot_settings (simulation_id)
    SELECT id
    FROM simulations;
  `);
}

async function ensureMarketBotLearningSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_market_bot_learned_weapons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      source_market_weapon_id INTEGER,
      name_key TEXT NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      attack REAL NOT NULL CHECK (attack > 0),
      defense REAL NOT NULL CHECK (defense > 0),
      health REAL NOT NULL CHECK (health > 0),
      price REAL NOT NULL CHECK (price > 0),
      learned_year INTEGER NOT NULL,
      learned_month INTEGER NOT NULL CHECK (learned_month BETWEEN 1 AND 12),
      use_count INTEGER NOT NULL DEFAULT 0 CHECK (use_count >= 0),
      last_used_year INTEGER,
      last_used_month INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (source_market_weapon_id) REFERENCES simulation_market_weapons(id) ON DELETE SET NULL,
      UNIQUE (simulation_id, name_key)
    );
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_market_bot_learning_simulation
    ON simulation_market_bot_learned_weapons(simulation_id, category, use_count, id);
  `);
}

async function synchronizeMarketBotCatalogNames(run, all) {
  const rows = await all(`
    SELECT id, name, category, bot_family_key, bot_version_index
    FROM simulation_market_weapons
    WHERE listing_source = 'ai_bot'
      AND bot_family_key IS NOT NULL
      AND bot_version_index IS NOT NULL;
  `);

  for (const row of rows) {
    const family = marketBotFamiliesByCategory[row.category]
      ?.find((candidate) => candidate.key === row.bot_family_key);
    const localizedName = family?.variants[Number(row.bot_version_index)]?.name;

    if (localizedName && localizedName !== row.name) {
      await run('UPDATE simulation_market_weapons SET name = ? WHERE id = ?;', [localizedName, row.id]);
    }
  }
}

export {
  ensureMarketBotLearningSchema,
  ensureMarketBotSchema,
  synchronizeMarketBotCatalogNames
};
