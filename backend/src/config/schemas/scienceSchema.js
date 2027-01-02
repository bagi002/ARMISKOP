// Naučni centri i tehnologija države (REQ-SW-1613). Dopuna je ponovljiva, a stare partije kreću od nivoa 0.
async function ensureScienceSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_science_centers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      city_id INTEGER NOT NULL,
      university_id INTEGER NOT NULL UNIQUE,
      xp REAL NOT NULL DEFAULT 0 CHECK (xp >= 0),
      branch TEXT NOT NULL DEFAULT 'industry',
      built_turn INTEGER NOT NULL DEFAULT 0,
      upkeep_payer_state_id INTEGER,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (city_id) REFERENCES simulation_cities(id) ON DELETE CASCADE,
      FOREIGN KEY (university_id) REFERENCES simulation_universities(id) ON DELETE CASCADE,
      FOREIGN KEY (upkeep_payer_state_id) REFERENCES simulation_states(id) ON DELETE SET NULL
    );
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_simulation_science_centers_sim ON simulation_science_centers(simulation_id);');
  // state_id je vlasnik tehnologije: konfederacija za sebe i članice, inače sama država.
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_technology (
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      branch TEXT NOT NULL,
      points REAL NOT NULL DEFAULT 0 CHECK (points >= 0),
      level INTEGER NOT NULL DEFAULT 0 CHECK (level >= 0),
      PRIMARY KEY (simulation_id, state_id, branch),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (state_id) REFERENCES simulation_states(id) ON DELETE CASCADE
    );
  `);
}

export { ensureScienceSchema };
