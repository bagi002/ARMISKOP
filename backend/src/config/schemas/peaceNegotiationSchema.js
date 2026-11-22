// Pregovori o miru (REQ-SW-609): lanac rundi ponuda u jednom ratu. Runda nosi uslove mira (isti oblik kao
// mirovni sporazum), posiljaoca (igrac ili AI drzava) i ko mora odgovoriti; prihvatanje svih potpisuje mir.
async function ensurePeaceNegotiationSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_peace_negotiations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      war_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      result_message TEXT,
      opened_turn INTEGER NOT NULL DEFAULT 0,
      closed_turn INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_peace_negotiations_war ON simulation_peace_negotiations(simulation_id, war_id, status);');
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_peace_negotiation_rounds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      negotiation_id INTEGER NOT NULL,
      round_number INTEGER NOT NULL,
      sender_state_id INTEGER NOT NULL,
      sender_player_id INTEGER,
      body_json TEXT NOT NULL,
      required_player_ids TEXT NOT NULL DEFAULT '[]',
      approved_player_ids TEXT NOT NULL DEFAULT '[]',
      required_ai_state_ids TEXT NOT NULL DEFAULT '[]',
      ai_approved_state_ids TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'pending',
      note TEXT,
      created_turn INTEGER NOT NULL DEFAULT 0,
      answered_turn INTEGER,
      FOREIGN KEY (negotiation_id) REFERENCES simulation_peace_negotiations(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_peace_rounds_negotiation ON simulation_peace_negotiation_rounds(negotiation_id, round_number);');
}

export { ensurePeaceNegotiationSchema };
