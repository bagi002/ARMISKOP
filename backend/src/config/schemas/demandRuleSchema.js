// Trajna pravila za zahtjeve republika i trag njihove primjene (REQ-SW-1444). Prazan member_state_id važi za sve republike.
async function ensureDemandRuleSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_demand_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      member_state_id INTEGER,
      threshold_percent INTEGER NOT NULL,
      above_answer TEXT NOT NULL,
      below_answer TEXT NOT NULL,
      asks_when_cold INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_turn INTEGER NOT NULL,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE,
      FOREIGN KEY (member_state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE UNIQUE INDEX IF NOT EXISTS idx_demand_rules_scope ON simulation_demand_rules(state_id, IFNULL(member_state_id, 0));');
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_demand_rule_answers (
      decision_id INTEGER PRIMARY KEY,
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      member_name TEXT NOT NULL,
      turn_number INTEGER NOT NULL,
      answer TEXT NOT NULL,
      contribution_percent INTEGER,
      relation_delta REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (decision_id) REFERENCES simulation_pending_decisions(id) ON DELETE CASCADE,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_demand_rule_answers_turn ON simulation_demand_rule_answers(state_id, turn_number);');
}

export { ensureDemandRuleSchema };
