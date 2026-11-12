// Knjiga prihoda drzave po potezu i kategoriji (REQ-SW-265).
// income_ledger_since_turn: prvi potez sa evidencijom; za simulacije starije od tabele to je potez
// u toku pri uvodjenju (raniji potezi nemaju podatke), a nove simulacije imaju NULL (evidencija od pocetka).
async function ensureStateIncomeSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_state_turn_incomes (
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      turn_number INTEGER NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      PRIMARY KEY (state_id, turn_number, category),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run(`CREATE INDEX IF NOT EXISTS idx_state_turn_incomes_simulation
    ON simulation_state_turn_incomes(simulation_id, turn_number);`);
  const columns = await all('PRAGMA table_info(simulations);');
  if (!columns.some((column) => column.name === 'income_ledger_since_turn')) {
    await run('ALTER TABLE simulations ADD COLUMN income_ledger_since_turn INTEGER;');
    await run('UPDATE simulations SET income_ledger_since_turn = turn_number;');
  }
}

export { ensureStateIncomeSchema };
