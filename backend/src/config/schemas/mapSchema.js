import { ensureMapTemplateSchema } from './mapTemplateSchema.js';
async function addMissingColumns(run, all, table, columns) {
  const existing = new Set((await all(`PRAGMA table_info(${table});`)).map((column) => column.name));
  for (const [name, definition] of columns) {
    if (!existing.has(name)) await run(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition};`);
  }
}

async function ensureMapSchema(run, all) {
  await run(`
    CREATE TABLE IF NOT EXISTS simulation_maps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      simulation_id INTEGER NOT NULL UNIQUE,
      seed TEXT NOT NULL,
      generator_version TEXT NOT NULL,
      cell_km2 INTEGER NOT NULL CHECK (cell_km2 > 0),
      grid_cols INTEGER NOT NULL CHECK (grid_cols > 0),
      grid_rows INTEGER NOT NULL CHECK (grid_rows > 0),
      land_cells TEXT NOT NULL,
      holders TEXT NOT NULL,
      officials TEXT NOT NULL,
      anchors TEXT NOT NULL DEFAULT '{}',
      version INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (simulation_id) REFERENCES simulations(id) ON DELETE CASCADE
    );
  `);

  await addMissingColumns(run, all, 'simulation_states', [['color', 'TEXT']]);
  // Podesavanja i rucne izmjene kozmetickih detalja iz kreiranja (REQ-SW-343); NULL = podrazumijevani izgled.
  await addMissingColumns(run, all, 'simulation_maps', [['decor', 'TEXT']]);
  await addMissingColumns(run, all, 'simulation_battles', [
    ['map_anchor_x', 'REAL'],
    ['map_anchor_y', 'REAL'],
    ['map_width_factor', 'REAL'],
    ['map_target_cells', 'TEXT'],
    ['map_backline_cells', 'TEXT'],
    ['allied_returns', 'TEXT']
  ]);
  await ensureMapTemplateSchema(run);
}

export { ensureMapSchema };
