async function ensureMarketWeaponSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_market_weapons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      attack REAL NOT NULL CHECK (attack > 0),
      defense REAL NOT NULL CHECK (defense > 0),
      health REAL NOT NULL CHECK (health > 0),
      price REAL NOT NULL CHECK (price > 0),
      sold_copies INTEGER NOT NULL DEFAULT 0 CHECK (sold_copies >= 0),
      listing_source TEXT NOT NULL DEFAULT 'manual',
      bot_family_key TEXT,
      bot_version_index INTEGER,
      listed_year INTEGER,
      listed_month INTEGER,
      is_withdrawn INTEGER NOT NULL DEFAULT 0,
      withdrawn_year INTEGER,
      withdrawn_month INTEGER,
      withdrawal_reason TEXT,
      listed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);

  const marketWeaponColumns = await all('PRAGMA table_info(simulation_market_weapons);');
  const hasListedAtColumn = marketWeaponColumns.some((column) => column.name === 'listed_at');
  const hasListedYearColumn = marketWeaponColumns.some((column) => column.name === 'listed_year');
  const hasListedMonthColumn = marketWeaponColumns.some((column) => column.name === 'listed_month');
  const hasCreatedAtColumn = marketWeaponColumns.some((column) => column.name === 'created_at');
  const hasSoldCopiesColumn = marketWeaponColumns.some((column) => column.name === 'sold_copies');
  const hasWithdrawnFlagColumn = marketWeaponColumns.some((column) => column.name === 'is_withdrawn');
  const hasWithdrawnYearColumn = marketWeaponColumns.some((column) => column.name === 'withdrawn_year');
  const hasWithdrawnMonthColumn = marketWeaponColumns.some((column) => column.name === 'withdrawn_month');
  const hasWithdrawalReasonColumn = marketWeaponColumns.some((column) => column.name === 'withdrawal_reason');
  const hasListingSourceColumn = marketWeaponColumns.some((column) => column.name === 'listing_source');
  const hasBotFamilyKeyColumn = marketWeaponColumns.some((column) => column.name === 'bot_family_key');
  const hasBotVersionIndexColumn = marketWeaponColumns.some((column) => column.name === 'bot_version_index');

  if (!hasSoldCopiesColumn) {
    await run(`
      ALTER TABLE simulation_market_weapons
      ADD COLUMN sold_copies INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasListedAtColumn) {
    await run(`
      ALTER TABLE simulation_market_weapons
      ADD COLUMN listed_at TEXT;
    `);

    if (hasCreatedAtColumn) {
      await run(`
        UPDATE simulation_market_weapons
        SET listed_at = COALESCE(created_at, CURRENT_TIMESTAMP)
        WHERE listed_at IS NULL;
      `);
    } else {
      await run(`
        UPDATE simulation_market_weapons
        SET listed_at = CURRENT_TIMESTAMP
        WHERE listed_at IS NULL;
      `);
    }
  }

  if (!hasListedYearColumn) {
    await run(`
      ALTER TABLE simulation_market_weapons
      ADD COLUMN listed_year INTEGER;
    `);
  }

  if (!hasListedMonthColumn) {
    await run(`
      ALTER TABLE simulation_market_weapons
      ADD COLUMN listed_month INTEGER;
    `);
  }

  if (!hasWithdrawnFlagColumn) {
    await run(`
      ALTER TABLE simulation_market_weapons
      ADD COLUMN is_withdrawn INTEGER NOT NULL DEFAULT 0;
    `);
  }

  if (!hasWithdrawnYearColumn) {
    await run(`
      ALTER TABLE simulation_market_weapons
      ADD COLUMN withdrawn_year INTEGER;
    `);
  }

  if (!hasWithdrawnMonthColumn) {
    await run(`
      ALTER TABLE simulation_market_weapons
      ADD COLUMN withdrawn_month INTEGER;
    `);
  }

  if (!hasWithdrawalReasonColumn) {
    await run(`
      ALTER TABLE simulation_market_weapons
      ADD COLUMN withdrawal_reason TEXT;
    `);
  }

  if (!hasListingSourceColumn) {
    await run(`
      ALTER TABLE simulation_market_weapons
      ADD COLUMN listing_source TEXT NOT NULL DEFAULT 'manual';
    `);
  }

  if (!hasBotFamilyKeyColumn) {
    await run(`
      ALTER TABLE simulation_market_weapons
      ADD COLUMN bot_family_key TEXT;
    `);
  }

  if (!hasBotVersionIndexColumn) {
    await run(`
      ALTER TABLE simulation_market_weapons
      ADD COLUMN bot_version_index INTEGER;
    `);
  }

  for (const columnName of ['base_attack', 'base_defense', 'base_health']) {
    if (!marketWeaponColumns.some((column) => column.name === columnName)) {
      await run(`ALTER TABLE simulation_market_weapons ADD COLUMN ${columnName} REAL;`);
    }
  }

  await run(`
    UPDATE simulation_market_weapons
    SET listed_year = COALESCE(
      listed_year,
      (
        SELECT COALESCE(s.current_year, s.start_year)
        FROM simulations s
        WHERE s.id = simulation_market_weapons.simulation_id
      )
    )
    WHERE listed_year IS NULL;
  `);

  await run(`
    UPDATE simulation_market_weapons
    SET listed_month = COALESCE(
      listed_month,
      (
        SELECT
          CASE
            WHEN s.current_month IS NULL OR s.current_month < 1 OR s.current_month > 12 THEN 1
            ELSE s.current_month
          END
        FROM simulations s
        WHERE s.id = simulation_market_weapons.simulation_id
      )
    )
    WHERE listed_month IS NULL;
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_market_weapons_simulation
    ON simulation_market_weapons(simulation_id, listed_at DESC, id DESC);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_market_weapons_active
    ON simulation_market_weapons(simulation_id, is_withdrawn, listed_year DESC, listed_month DESC, id DESC);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_market_weapons_withdrawn_history
    ON simulation_market_weapons(simulation_id, is_withdrawn, withdrawn_year DESC, withdrawn_month DESC, id DESC);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_market_weapons_bot_family
    ON simulation_market_weapons(simulation_id, listing_source, bot_family_key, bot_version_index);
  `);
}

export { ensureMarketWeaponSchema };
