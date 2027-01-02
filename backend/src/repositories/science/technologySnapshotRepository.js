import { all, run } from '../../config/database.js';

async function loadOwnershipSnapshot(simulationId) {
  const members = await all('SELECT state_id, owner_id FROM simulation_technology_members WHERE simulation_id = ?;', [simulationId]);
  const cities = await all(
    'SELECT city_id, holder_state_id, official_state_id FROM simulation_technology_cities WHERE simulation_id = ?;', [simulationId]
  );
  return {
    owners: new Map(members.map((row) => [Number(row.state_id), Number(row.owner_id)])),
    cities: new Map(cities.map((row) => [Number(row.city_id), { holder: Number(row.holder_state_id), official: Number(row.official_state_id) }]))
  };
}

// Upisuju se samo razlike.
async function saveOwnershipSnapshot(simulationId, previous, current) {
  for (const [stateId, owner] of current.owners) {
    if (previous.owners.get(stateId) === owner) continue;
    await run(
      `INSERT INTO simulation_technology_members (simulation_id, state_id, owner_id) VALUES (?, ?, ?)
       ON CONFLICT (simulation_id, state_id) DO UPDATE SET owner_id = excluded.owner_id;`,
      [simulationId, stateId, owner]
    );
  }
  for (const [cityId, city] of current.cities) {
    const old = previous.cities.get(cityId);
    if (old && old.holder === city.holder && old.official === city.official) continue;
    await run(
      `INSERT INTO simulation_technology_cities (simulation_id, city_id, holder_state_id, official_state_id) VALUES (?, ?, ?, ?)
       ON CONFLICT (simulation_id, city_id) DO UPDATE SET holder_state_id = excluded.holder_state_id, official_state_id = excluded.official_state_id;`,
      [simulationId, cityId, city.holder, city.official]
    );
  }
}

// Map("država:konfederacija" -> { grana: { points, turn } }).
async function loadDepartures(simulationId) {
  const rows = await all(
    'SELECT state_id, owner_id, branch, points, turn FROM simulation_technology_departures WHERE simulation_id = ?;', [simulationId]
  );
  const result = new Map();
  rows.forEach((row) => {
    const key = `${Number(row.state_id)}:${Number(row.owner_id)}`;
    if (!result.has(key)) result.set(key, {});
    result.get(key)[row.branch] = { points: Number(row.points), turn: Number(row.turn) };
  });
  return result;
}

async function saveDeparture(simulationId, { stateId, ownerId, branch, points }, turn) {
  await run(
    `INSERT INTO simulation_technology_departures (simulation_id, state_id, owner_id, branch, points, turn) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (simulation_id, state_id, owner_id, branch) DO UPDATE SET points = excluded.points, turn = excluded.turn;`,
    [simulationId, stateId, ownerId, branch, points, turn]
  );
}

async function deleteDepartures(simulationId, stateId, ownerId) {
  await run('DELETE FROM simulation_technology_departures WHERE simulation_id = ? AND state_id = ? AND owner_id = ?;',
    [simulationId, stateId, ownerId]);
}

export { deleteDepartures, loadDepartures, loadOwnershipSnapshot, saveDeparture, saveOwnershipSnapshot };
