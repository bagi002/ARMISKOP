// Koja je drzava osnovala i finansira vladu u egzilu (REQ-SW-649). host_state_id = dijaspora zbog koje je osnovana (REQ-SW-657).
async function ensureKinSupportSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_kin_movements (
      movement_state_id INTEGER PRIMARY KEY,
      simulation_id INTEGER NOT NULL,
      sponsor_state_id INTEGER NOT NULL,
      created_turn INTEGER NOT NULL,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (movement_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (sponsor_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_kin_movements_sponsor ON simulation_kin_movements(simulation_id, sponsor_state_id);');
  const columns = await all('PRAGMA table_info(simulation_kin_movements);');
  if (!columns.some((column) => column.name === 'host_state_id')) {
    await run('ALTER TABLE simulation_kin_movements ADD COLUMN host_state_id INTEGER REFERENCES simulation_states(id) ON DELETE SET NULL;');
  }
  // REQ-SW-706: pokret i sponzor nikad nemaju istog igraca; stari pokreti koje je vodio igrac sponzora prelaze na AI
  // (Full AI im pali repairAiGovernance na sledecem obracunu poteza).
  await run(`
    UPDATE simulation_states SET player_id = NULL
    WHERE player_id IS NOT NULL AND id IN (
      SELECT k.movement_state_id FROM simulation_kin_movements k
      INNER JOIN simulation_states sponsor ON sponsor.id = k.sponsor_state_id
      INNER JOIN simulation_states movement ON movement.id = k.movement_state_id
      WHERE sponsor.player_id = movement.player_id
    );
  `);
}

export { ensureKinSupportSchema };
