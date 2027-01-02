// Jedinice na mapi (REQ-SW-346, REQ-SW-347): celija, ostatak koraka i naredjenje (JSON); bazni grad vojske.
async function addMissingColumns(run, all, table, columns) {
  const existing = new Set((await all(`PRAGMA table_info(${table});`)).map((column) => column.name));
  for (const [name, definition] of columns) {
    if (!existing.has(name)) await run(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition};`);
  }
}

async function ensureArmyMovementSchema(run, all) {
  await addMissingColumns(run, all, 'simulation_army_groups', [
    ['map_cell', 'INTEGER'],
    ['move_progress', 'REAL NOT NULL DEFAULT 0'],
    ['map_order', 'TEXT']
  ]);
  await addMissingColumns(run, all, 'simulation_armies', [
    ['base_city_id', 'INTEGER'],
    // Posljednji potez u kojem je ministar odbrane reformisao vojsku (REQ-SW-1532).
    ['reform_turn', 'INTEGER']
  ]);
}

export { ensureArmyMovementSchema };
