// Izvještaj poteza po državi igrača (REQ-SW-1382): stanje prije obračuna, pa razlika poslije njega.
async function ensureTurnReportSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_turn_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      player_id INTEGER NOT NULL,
      is_complete INTEGER NOT NULL DEFAULT 0,
      content TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      UNIQUE (simulation_id, turn_number, state_id)
    );
  `);
}

export { ensureTurnReportSchema };
