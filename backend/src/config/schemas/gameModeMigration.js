// Jednokratni prelaz na cetiri moda igre (REQ-SW-570): 'single'/NULL -> 'gm', stari 'multiplayer' -> 'gm_multiplayer'.
// Marker sprecava ponovno pokretanje, jer poslije prelaza 'multiplayer' znaci novi mod sa AI drzavama.
const MIGRATION_ID = 'game-modes-v1';

async function migrateGameModes(run, all) {
  await run(`CREATE TABLE IF NOT EXISTS armiskop_data_migrations (
    id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, details TEXT NOT NULL
  );`);
  const [marker] = await all('SELECT id FROM armiskop_data_migrations WHERE id = ?;', [MIGRATION_ID]);
  if (marker) return;
  await run('BEGIN TRANSACTION;');
  try {
    const gm = await run("UPDATE simulations SET mode = 'gm' WHERE mode = 'single' OR mode IS NULL OR mode = '';");
    const gmMultiplayer = await run("UPDATE simulations SET mode = 'gm_multiplayer' WHERE mode = 'multiplayer';");
    const details = JSON.stringify({ gm: gm?.changes ?? 0, gmMultiplayer: gmMultiplayer?.changes ?? 0 });
    await run('INSERT INTO armiskop_data_migrations (id, details) VALUES (?, ?);', [MIGRATION_ID, details]);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

export { MIGRATION_ID as GAME_MODES_MIGRATION_ID, migrateGameModes };
