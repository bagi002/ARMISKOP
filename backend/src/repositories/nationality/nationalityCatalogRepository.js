import { all, run } from '../../config/database.js';

// Katalog nacionalnosti partije i titularna nacionalnost drzave (REQ-SW-641). Zapisi nastaju samo pri kreiranju
// partije iz scenarija; radnje u igri biraju iskljucivo postojece.
async function insertCatalog(simulationId, catalog) {
  const idByKey = new Map();
  for (const entry of catalog) {
    const result = await run(
      'INSERT INTO simulation_nationalities (simulation_id, catalog_key, name, color) VALUES (?, ?, ?, ?);',
      [simulationId, entry.id, entry.name, entry.color ?? null]
    );
    idByKey.set(entry.id, Number(result.lastID));
  }
  return idByKey;
}

async function listNationalities(simulationId) {
  const rows = await all('SELECT id, name, color FROM simulation_nationalities WHERE simulation_id = ? ORDER BY id;', [simulationId]);
  return rows.map((row) => ({ id: Number(row.id), name: row.name, color: row.color ?? null }));
}

// Map(stateId -> nationalityId) za sve drzave partije koje imaju titularnu (i pripojene, zbog istorije).
async function loadStateNationalityMap(simulationId) {
  const rows = await all('SELECT id, nationality_id FROM simulation_states WHERE simulation_id = ? AND nationality_id IS NOT NULL;', [simulationId]);
  return new Map(rows.map((row) => [Number(row.id), Number(row.nationality_id)]));
}

async function findTitularNationalityId(simulationId, stateId) {
  const [row] = await all('SELECT nationality_id FROM simulation_states WHERE simulation_id = ? AND id = ?;', [simulationId, stateId]);
  return row?.nationality_id ? Number(row.nationality_id) : null;
}

async function setTitularNationality(stateId, nationalityId) {
  await run('UPDATE simulation_states SET nationality_id = ? WHERE id = ?;', [nationalityId, stateId]);
}

// Nova drzava: igrac mora izabrati nacionalnost koja vec postoji u ovoj partiji.
async function requireNationalityId(simulationId, value, label = 'Nova država') {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) throw new Error(`${label}: izaberi postojeću nacionalnost.`);
  const [row] = await all('SELECT id FROM simulation_nationalities WHERE simulation_id = ? AND id = ?;', [simulationId, id]);
  if (!row) throw new Error(`${label}: izabrana nacionalnost ne postoji u ovoj partiji.`);
  return id;
}

export { findTitularNationalityId, insertCatalog, listNationalities, loadStateNationalityMap, requireNationalityId, setTitularNationality };
