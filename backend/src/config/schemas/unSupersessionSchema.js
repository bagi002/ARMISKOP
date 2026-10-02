// Rezolucija moze izmeniti ili ukinuti vise ranijih rezolucija (REQ-SW-203).
async function ensureUnSupersessionSchema(run) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_un_resolution_supersessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL,
      resolution_id INTEGER NOT NULL,
      target_resolution_id INTEGER NOT NULL,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE,
      FOREIGN KEY (resolution_id) REFERENCES simulation_un_resolutions(id) ON DELETE CASCADE,
      FOREIGN KEY (target_resolution_id) REFERENCES simulation_un_resolutions(id) ON DELETE CASCADE,
      UNIQUE (resolution_id, target_resolution_id)
    );
  `);
  await run(`
    CREATE INDEX IF NOT EXISTS idx_un_supersessions_target
    ON simulation_un_resolution_supersessions(simulation_id, target_resolution_id);
  `);
  // Prenos ranijih veza (jedna ukinuta ili zamenjena rezolucija po koloni) u tabelu veza.
  await run(`
    INSERT OR IGNORE INTO simulation_un_resolution_supersessions (simulation_id, resolution_id, target_resolution_id)
    SELECT simulation_id, id, COALESCE(repeals_resolution_id, replaces_resolution_id)
    FROM simulation_un_resolutions
    WHERE COALESCE(repeals_resolution_id, replaces_resolution_id) IS NOT NULL;
  `);
}

export { ensureUnSupersessionSchema };
