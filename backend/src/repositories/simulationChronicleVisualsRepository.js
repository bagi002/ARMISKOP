import { all } from '../config/database.js';

// Podaci za slike u Hronici (REQ-SW-1381): snimci posljednjih izdanja i položaj gradova iz vijesti.
function parse(value) {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

async function listEditionHistory(simulationId, turnNumber, limit) {
  const rows = await all(
    `SELECT turn_number, json_extract(snapshot, '$.states') AS states, json_extract(snapshot, '$.world') AS world
       FROM simulation_chronicle_editions
      WHERE simulation_id = ? AND turn_number <= ? AND json_valid(snapshot)
      ORDER BY turn_number DESC LIMIT ?;`,
    [simulationId, turnNumber, limit]
  );
  return rows.reverse().map((row) => ({ turnNumber: Number(row.turn_number), states: parse(row.states) ?? {}, world: parse(row.world) ?? {} }));
}

// Držaoci ćelija i članstvo u konfederacijama iz snimka traženog i prethodnog izdanja; stara izdanja nemaju kartu.
async function listEditionHolders(simulationId, turnNumber) {
  const rows = await all(
    `SELECT turn_number, json_extract(snapshot, '$.map') AS map, json_extract(snapshot, '$.politics.confederations') AS confederations
       FROM simulation_chronicle_editions
      WHERE simulation_id = ? AND turn_number <= ? AND json_valid(snapshot)
      ORDER BY turn_number DESC LIMIT 2;`,
    [simulationId, turnNumber]
  );
  const [current, previous] = rows;
  if (!current || Number(current.turn_number) !== turnNumber) return { current: null, previous: null };
  return {
    current: parse(current.map), previous: parse(previous?.map),
    confederations: parse(current.confederations), previousConfederations: parse(previous?.confederations)
  };
}

async function listCityCells(simulationId, cityIds) {
  if (!cityIds.length) return [];
  const rows = await all(
    `SELECT id, name, map_cell, is_capital FROM simulation_cities
      WHERE simulation_id = ? AND map_cell IS NOT NULL AND id IN (${cityIds.map(() => '?').join(', ')}) ORDER BY id;`,
    [simulationId, ...cityIds]
  );
  return rows.map((row) => ({ id: Number(row.id), name: row.name, cell: Number(row.map_cell), isCapital: Number(row.is_capital) === 1 }));
}

// Učesnici ratova do poteza izdanja, stranu po stranu: karta uz vijest pokazuje ko ratuje.
async function listWarStates(simulationId, warIds, turnNumber) {
  if (!warIds.length) return {};
  const rows = await all(
    `SELECT war_id, state_id FROM simulation_war_participants
      WHERE simulation_id = ? AND state_id IS NOT NULL AND joined_turn_number <= ?
        AND war_id IN (${warIds.map(() => '?').join(', ')}) ORDER BY war_id, side, id;`,
    [simulationId, turnNumber, ...warIds]
  );
  const states = {};
  for (const row of rows) (states[Number(row.war_id)] ??= []).push(Number(row.state_id));
  return states;
}

export { listCityCells, listEditionHistory, listEditionHolders, listWarStates };
