import fs from 'node:fs/promises';
import path from 'node:path';

// Jednokratni prelaz starih partija (REQ-SW-641): svaka drzava dobija nacionalnost svog imena i boje, pa je
// znacenje starih podataka isto; shema rodjenih je 100% titularna zvanicnog vlasnika, kao staro pravilo.
// Nista staro se ne mijenja ni brise; prije upisa se pravi kopija baze (VACUUM INTO obuhvata i WAL).
const MIGRATION_ID = 'nationality-entity-v1';

async function backupDatabase(run, databasePath) {
  const directory = path.join(path.dirname(databasePath), 'backups');
  await fs.mkdir(directory, { recursive: true });
  const target = path.join(directory, `before-${MIGRATION_ID}-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`);
  await run('VACUUM INTO ?;', [target]);
  return target;
}

async function tableExists(all, table) {
  return (await all("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?;", [table])).length > 0;
}

async function createCatalog(run, all, simulationId, legacy) {
  const referenced = [];
  for (const table of legacy) {
    const rows = await all(`SELECT DISTINCT nationality_state_id AS id FROM ${table} WHERE simulation_id = ?;`, [simulationId]);
    referenced.push(...rows.map((row) => Number(row.id)));
  }
  const states = await all('SELECT id, name, color, is_un_entity FROM simulation_states WHERE simulation_id = ?;', [simulationId]);
  const sources = new Map(states.filter((row) => Number(row.is_un_entity) !== 1).map((row) => [Number(row.id), row]));
  // Obrisana drzava ili UN na koje upucuju stari redovi dobijaju svoj zapis, da se stanovnici ne izgube.
  referenced.forEach((id) => {
    if (!sources.has(id)) sources.set(id, states.find((row) => Number(row.id) === id) ?? { id, name: `Država #${id}`, color: null });
  });
  for (const [stateId, source] of sources) {
    await run(
      'INSERT OR IGNORE INTO simulation_nationalities (simulation_id, catalog_key, name, color) VALUES (?, ?, ?, ?);',
      [simulationId, `state-${stateId}`, source.name, source.color ?? null]
    );
  }
}

const MAPPED = (alias, column) => `
  INNER JOIN simulation_nationalities n
    ON n.simulation_id = ${alias}.simulation_id AND n.catalog_key = 'state-' || ${alias}.${column}`;

async function copyLegacyRows(run, all, simulationId, legacy) {
  if (legacy.includes('simulation_city_nationalities')) {
    await run(`INSERT OR IGNORE INTO simulation_city_population_nationalities (simulation_id, city_id, nationality_id, population)
      SELECT o.simulation_id, o.city_id, n.id, o.population FROM simulation_city_nationalities o ${MAPPED('o', 'nationality_state_id')}
      WHERE o.simulation_id = ?;`, [simulationId]);
  }
  if (legacy.includes('simulation_state_nationality_turn_stats')) {
    await run(`INSERT OR IGNORE INTO simulation_population_nationality_stats (simulation_id, state_id, turn_number, nationality_id, population)
      SELECT o.simulation_id, o.state_id, o.turn_number, n.id, o.population FROM simulation_state_nationality_turn_stats o
      ${MAPPED('o', 'nationality_state_id')} WHERE o.simulation_id = ?;`, [simulationId]);
  }
  const updates = [
    ['simulation_states', 'id', ' AND COALESCE(is_un_entity, 0) = 0'],
    ['simulation_engineers', 'nationality_state_id', ''],
    ['simulation_uprisings', 'nationality_state_id', '']
  ];
  for (const [table, column, filter] of updates) {
    await run(`UPDATE ${table} SET nationality_id = (
        SELECT n.id FROM simulation_nationalities n
        WHERE n.simulation_id = ${table}.simulation_id AND n.catalog_key = 'state-' || ${table}.${column})
      WHERE simulation_id = ? AND nationality_id IS NULL${filter};`, [simulationId]);
  }
}

async function createBirthShares(run, all, simulationId) {
  const [map] = await all('SELECT land_cells, officials FROM simulation_maps WHERE simulation_id = ?;', [simulationId]);
  const cells = map ? JSON.parse(map.land_cells) : [];
  const officials = map ? JSON.parse(map.officials) : [];
  const officialByCell = new Map(cells.map((cell, index) => [Number(cell), officials[index]]));
  const titular = new Map((await all(
    'SELECT id, nationality_id FROM simulation_states WHERE simulation_id = ? AND nationality_id IS NOT NULL;',
    [simulationId]
  )).map((row) => [Number(row.id), row.nationality_id]));
  for (const city of await all('SELECT id, state_id, map_cell FROM simulation_cities WHERE simulation_id = ?;', [simulationId])) {
    const nationality = titular.get(Number(officialByCell.get(Number(city.map_cell)))) ?? titular.get(Number(city.state_id));
    if (nationality === undefined) continue;
    await run(
      'INSERT OR IGNORE INTO simulation_city_birth_shares (simulation_id, city_id, nationality_id, percent) VALUES (?, ?, ?, 100);',
      [simulationId, city.id, nationality]
    );
  }
}

async function migrateNationalityModel(run, all, databasePath) {
  await run(`CREATE TABLE IF NOT EXISTS armiskop_data_migrations (
    id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, details TEXT NOT NULL);`);
  if ((await all('SELECT 1 FROM armiskop_data_migrations WHERE id = ?;', [MIGRATION_ID])).length) return { status: 'already_applied' };

  const simulations = await all('SELECT id FROM simulations;');
  const legacy = [];
  for (const table of ['simulation_city_nationalities', 'simulation_state_nationality_turn_stats', 'simulation_engineers', 'simulation_uprisings']) {
    if (await tableExists(all, table)) legacy.push(table);
  }
  const backupPath = simulations.length && databasePath ? await backupDatabase(run, databasePath) : null;
  await run('BEGIN TRANSACTION;');
  try {
    for (const { id } of simulations) {
      await createCatalog(run, all, id, legacy);
      await copyLegacyRows(run, all, id, legacy);
      await createBirthShares(run, all, id);
    }
    await run('INSERT INTO armiskop_data_migrations (id, details) VALUES (?, ?);',
      [MIGRATION_ID, JSON.stringify({ backupPath, simulations: simulations.length })]);
    await run('COMMIT;');
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
  return { status: 'applied', backupPath };
}

export { MIGRATION_ID, migrateNationalityModel };
