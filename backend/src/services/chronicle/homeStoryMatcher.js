import { all } from '../../config/database.js';

async function listIds(sql, params) {
  return new Set((await all(sql, params)).map((row) => Number(row.id)));
}

// Domaća vijest pominje neku od zadatih država, njen grad ili vojsku, ili rat u kom učestvuje (REQ-SW-1383, REQ-SW-1424).
async function buildHomeMatcher(stateIds) {
  const marks = stateIds.map(() => '?').join(', ');
  const states = new Set(stateIds);
  const wars = await listIds(`SELECT DISTINCT war_id AS id FROM simulation_war_participants WHERE state_id IN (${marks});`, stateIds);
  const mine = {
    state: states, engineers: states, war: wars,
    city: await listIds(`SELECT id FROM simulation_cities WHERE state_id IN (${marks});`, stateIds),
    army: await listIds(`SELECT id FROM simulation_armies WHERE state_id IN (${marks});`, stateIds)
  };
  return (link) => (link.kind === 'battle' ? wars.has(Number(link.warId)) : Boolean(mine[link.kind]?.has(Number(link.id))));
}

export { buildHomeMatcher };
