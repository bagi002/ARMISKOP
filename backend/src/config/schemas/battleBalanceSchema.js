const carriedDamageColumns = [
  'attacker_air_carry',
  'attacker_ground_carry',
  'defender_air_carry',
  'defender_ground_carry'
];

async function addMissingColumn(run, columns, tableName, columnName, definition) {
  if (!columns.some((column) => column.name === columnName)) {
    await run(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition};`);
  }
}

async function ensureBattleBalanceColumns(run, all) {
  const battleColumns = await all('PRAGMA table_info(simulation_battles);');

  for (const columnName of carriedDamageColumns) {
    await addMissingColumn(run, battleColumns, 'simulation_battles', columnName, 'REAL NOT NULL DEFAULT 0');
  }

  const roundColumns = await all('PRAGMA table_info(simulation_battle_rounds);');
  await addMissingColumn(run, roundColumns, 'simulation_battle_rounds', 'balance_snapshot', "TEXT NOT NULL DEFAULT '{}'");

  const engagementColumns = await all('PRAGMA table_info(simulation_battle_engagements);');
  await addMissingColumn(
    run,
    engagementColumns,
    'simulation_battle_engagements',
    'is_un_contingent',
    'INTEGER NOT NULL DEFAULT 0'
  );

  const casualtyColumns = await all('PRAGMA table_info(simulation_battle_casualties);');
  await addMissingColumn(
    run,
    casualtyColumns,
    'simulation_battle_casualties',
    'is_un_contingent',
    'INTEGER NOT NULL DEFAULT 0'
  );
}

export { ensureBattleBalanceColumns };
