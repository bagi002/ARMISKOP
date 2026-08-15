async function ensureBattleTerritorialColumns(run, all) {
  const battleColumns = await all('PRAGMA table_info(simulation_battles);');

  for (const columnName of ['attacker_territorial_state_name', 'defender_territorial_state_name']) {
    if (!battleColumns.some((column) => column.name === columnName)) {
      await run(`ALTER TABLE simulation_battles ADD COLUMN ${columnName} TEXT;`);
    }
  }

  await run(`
    UPDATE simulation_battles
    SET
      attacker_territorial_state_name = COALESCE(attacker_territorial_state_name, attacker_state_name),
      defender_territorial_state_name = COALESCE(defender_territorial_state_name, defender_state_name);
  `);
}

export { ensureBattleTerritorialColumns };
