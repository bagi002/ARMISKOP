async function ensureSimulationArmyWeaponStackSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_army_weapon_stacks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      army_id INTEGER NOT NULL,
      group_id INTEGER NOT NULL,
      market_weapon_id INTEGER,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      attack REAL NOT NULL CHECK (attack > 0),
      defense REAL NOT NULL CHECK (defense > 0),
      health REAL NOT NULL CHECK (health > 0),
      price REAL NOT NULL CHECK (price > 0),
      quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
      purchase_year INTEGER,
      modernization_level INTEGER NOT NULL DEFAULT 0 CHECK (modernization_level >= 0 AND modernization_level <= 3),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (army_id) REFERENCES simulation_armies(id) ON DELETE CASCADE,
      FOREIGN KEY (group_id) REFERENCES simulation_army_groups(id) ON DELETE CASCADE,
      FOREIGN KEY (market_weapon_id) REFERENCES simulation_market_weapons(id) ON DELETE SET NULL
    );
  `);

  const weaponStackColumns = await all('PRAGMA table_info(simulation_army_weapon_stacks);');
  const hasPurchaseYear = weaponStackColumns.some((column) => column.name === 'purchase_year');
  const hasModernizationLevel = weaponStackColumns.some((column) => column.name === 'modernization_level');

  if (!hasPurchaseYear) {
    await run(`
      ALTER TABLE simulation_army_weapon_stacks
      ADD COLUMN purchase_year INTEGER;
    `);
  }

  if (!hasModernizationLevel) {
    await run(`
      ALTER TABLE simulation_army_weapon_stacks
      ADD COLUMN modernization_level INTEGER NOT NULL DEFAULT 0;
    `);
  }

  const agingColumns = [
    ['base_attack', 'REAL'],
    ['base_defense', 'REAL'],
    ['base_health', 'REAL'],
    ['purchase_month', 'INTEGER'],
    ['refit_months', 'INTEGER NOT NULL DEFAULT 0'],
    ['reserve_wear_months', 'REAL NOT NULL DEFAULT 0'],
    ['transit_kind', 'TEXT'],
    ['transit_ready_turn', 'INTEGER']
  ];

  for (const [columnName, columnType] of agingColumns) {
    if (!weaponStackColumns.some((column) => column.name === columnName)) {
      await run(`ALTER TABLE simulation_army_weapon_stacks ADD COLUMN ${columnName} ${columnType};`);
    }
  }

  await run(`
    CREATE INDEX IF NOT EXISTS idx_army_weapon_stacks_army
    ON simulation_army_weapon_stacks(simulation_id, army_id, group_id, id);
  `);

  await run(`
    CREATE INDEX IF NOT EXISTS idx_army_weapon_stacks_market_weapon
    ON simulation_army_weapon_stacks(simulation_id, market_weapon_id, id);
  `);
}

export { ensureSimulationArmyWeaponStackSchema };
