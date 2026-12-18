import { all } from '../config/database.js';

// Dodatni podaci o ratu za vesti: sastav strana, gubici i gradovi ustanka (REQ-SW-922).
function placeholders(ids) {
  return ids.map(() => '?').join(', ');
}

// Map warId -> { A: [imena], B: [imena] }; ucesnici koji su izasli iz rata se i dalje navode.
async function listWarSides(warIds) {
  const result = new Map();
  if (!warIds.length) return result;
  const rows = await all(
    `SELECT war_id, side, state_name_snapshot FROM simulation_war_participants
     WHERE war_id IN (${placeholders(warIds)}) ORDER BY id;`,
    warIds
  );
  rows.forEach((row) => {
    const entry = result.get(Number(row.war_id)) ?? { A: [], B: [] };
    if (entry[row.side]) entry[row.side].push(row.state_name_snapshot);
    result.set(Number(row.war_id), entry);
  });
  return result;
}

// Map warId -> { A, B } izgubljene jedinice po strani rata.
async function listWarLossTotals(warIds) {
  const result = new Map();
  if (!warIds.length) return result;
  const rows = await all(
    `SELECT b.war_id, c.war_side, SUM(c.lost_quantity) AS units
     FROM simulation_battle_casualties c INNER JOIN simulation_battles b ON b.id = c.battle_id
     WHERE b.war_id IN (${placeholders(warIds)}) GROUP BY b.war_id, c.war_side;`,
    warIds
  );
  rows.forEach((row) => {
    const entry = result.get(Number(row.war_id)) ?? { A: 0, B: 0 };
    if (row.war_side in entry) entry[row.war_side] = Number(row.units) || 0;
    result.set(Number(row.war_id), entry);
  });
  return result;
}

function parseIds(value) {
  try {
    const ids = JSON.parse(value ?? '[]');
    return Array.isArray(ids) ? ids.map(Number).filter(Number.isFinite) : [];
  } catch {
    return [];
  }
}

// Map uprisingId -> [{ id, name }] gradova obuhvacenih ustankom.
async function listUprisingCities(uprisings) {
  const result = new Map();
  const ids = [...new Set(uprisings.flatMap((row) => parseIds(row.city_ids)))];
  if (!ids.length) return result;
  const cities = await all(`SELECT id, name FROM simulation_cities WHERE id IN (${placeholders(ids)});`, ids);
  const byId = new Map(cities.map((city) => [Number(city.id), { id: Number(city.id), name: city.name }]));
  uprisings.forEach((row) => {
    result.set(Number(row.id), parseIds(row.city_ids).map((id) => byId.get(id)).filter(Boolean));
  });
  return result;
}

export { listUprisingCities, listWarLossTotals, listWarSides };
