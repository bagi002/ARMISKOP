// Posljednje poznato članstvo i držanje gradova (REQ-SW-1685). Po razlici se vidi ko je ušao, izašao ili obnovljen.
// Stare partije nemaju zapis: prvo usklađivanje ga samo upiše.
async function ensureTechnologyOwnershipSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_technology_members (
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      owner_id INTEGER NOT NULL,
      PRIMARY KEY (simulation_id, state_id),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
  // Poeni skinuti konfederaciji pri izlasku člana; vraćaju se ako se on vrati (REQ-SW-1683).
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_technology_departures (
      simulation_id INTEGER NOT NULL,
      state_id INTEGER NOT NULL,
      owner_id INTEGER NOT NULL,
      branch TEXT NOT NULL,
      points REAL NOT NULL CHECK (points >= 0),
      turn INTEGER NOT NULL,
      PRIMARY KEY (simulation_id, state_id, owner_id, branch),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_technology_cities (
      simulation_id INTEGER NOT NULL,
      city_id INTEGER NOT NULL,
      holder_state_id INTEGER NOT NULL,
      official_state_id INTEGER NOT NULL,
      PRIMARY KEY (simulation_id, city_id),
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);
}

export { ensureTechnologyOwnershipSchema };
